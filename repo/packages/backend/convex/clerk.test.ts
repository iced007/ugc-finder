/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { Webhook } from "svix";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { internal } from "./_generated/api";
import { getAuthUserId } from "./lib/auth";
import schema from "./schema";


const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

const ISSUER = "https://clerk.test";
const SECRET = `whsec_${btoa("jora-test-webhook-secret-32bytes")}`;

beforeEach(() => {
  vi.stubEnv("CLERK_JWT_ISSUER_DOMAIN", ISSUER);
  vi.stubEnv("CLERK_WEBHOOK_SECRET", SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

function userEvent(
  type: string,
  verification: "verified" | "unverified" = "verified",
) {
  return {
    type,
    data: {
      id: "user_clerk_1",
      first_name: "Rina",
      last_name: "Akter",
      primary_email_address_id: "idn_1",
      email_addresses: [
        {
          id: "idn_1",
          email_address: "Rina@Example.com",
          verification: { status: verification },
        },
      ],
    },
  };
}

function signed(body: unknown, secret = SECRET) {
  const payload = JSON.stringify(body);
  const id = `msg_${Math.random().toString(36).slice(2)}`;
  const timestamp = new Date();
  const signature = new Webhook(secret).sign(id, timestamp, payload);

  return {
    method: "POST",
    headers: {
      "svix-id": id,
      "svix-timestamp": String(Math.floor(timestamp.getTime() / 1000)),
      "svix-signature": signature,
    },
    body: payload,
  };
}

async function allUsers(t: ReturnType<typeof convexTest>) {
  return await t.run(async (ctx) => await ctx.db.query("users").collect());
}

describe("Clerk webhook", () => {
  test("a new Clerk user gets a new users row with no role", async () => {
    const t = convexTest(schema, modules);

    const response = await t.fetch(
      "/clerk-webhook",
      signed(userEvent("user.created")),
    );

    expect(response.status).toBe(200);
    const users = await allUsers(t);
    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({
      clerkId: "user_clerk_1",
      email: "rina@example.com",
      name: "Rina Akter",
    });
    expect(users[0].role).toBeUndefined();
    expect(users[0].username).toBeUndefined();
  });

  test("a repeated event changes nothing", async () => {
    const t = convexTest(schema, modules);

    await t.fetch("/clerk-webhook", signed(userEvent("user.created")));
    const before = await allUsers(t);
    await t.fetch("/clerk-webhook", signed(userEvent("user.created")));
    await t.fetch("/clerk-webhook", signed(userEvent("user.updated")));

    expect(await allUsers(t)).toEqual(before);
  });

  test("an unverified email is not copied", async () => {
    const t = convexTest(schema, modules);

    await t.fetch(
      "/clerk-webhook",
      signed(userEvent("user.created", "unverified")),
    );

    const users = await allUsers(t);
    expect(users).toHaveLength(1);
    expect(users[0].email).toBeUndefined();
  });

  test("a bad signature is refused with 400", async () => {
    const t = convexTest(schema, modules);
    const other = `whsec_${btoa("some-other-secret-of-32-bytes!!!")}`;

    const response = await t.fetch(
      "/clerk-webhook",
      signed(userEvent("user.created"), other),
    );

    expect(response.status).toBe(400);
    expect(await allUsers(t)).toHaveLength(0);
  });

  test("user.deleted only clears the link", async () => {
    const t = convexTest(schema, modules);

    await t.fetch("/clerk-webhook", signed(userEvent("user.created")));
    await t.fetch(
      "/clerk-webhook",
      signed({ type: "user.deleted", data: { id: "user_clerk_1" } }),
    );

    const users = await allUsers(t);
    expect(users).toHaveLength(1);
    expect(users[0].clerkId).toBeUndefined();
    expect(users[0].email).toBe("rina@example.com");
  });
});

describe("getAuthUserId", () => {
  test("a Clerk identity resolves to the linked users row", async () => {
    const t = convexTest(schema, modules);
    const userId = await t.mutation(internal.clerk.upsertFromClerk, {
      clerkId: "user_clerk_1",
    });

    const asClerk = t.withIdentity({ subject: "user_clerk_1", issuer: ISSUER });
    expect(await asClerk.run(async (ctx) => await getAuthUserId(ctx))).toBe(
      userId,
    );

    const unlinked = t.withIdentity({ subject: "user_other", issuer: ISSUER });
    expect(
      await unlinked.run(async (ctx) => await getAuthUserId(ctx)),
    ).toBeNull();
  });

});
