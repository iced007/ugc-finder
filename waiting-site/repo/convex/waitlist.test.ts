/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

describe("waitlist.join", () => {
  test("stores a normalized email once", async () => {
    const t = convexTest(schema, modules);
    const first = await t.mutation(api.waitlist.join, { email: "  Rina@Example.COM ", role: "creator" });
    const again = await t.mutation(api.waitlist.join, { email: "rina@example.com", role: "brand" });
    expect(first).toEqual({ alreadyJoined: false });
    expect(again).toEqual({ alreadyJoined: true });
    const rows = await t.run((ctx) => ctx.db.query("waitlist").collect());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ email: "rina@example.com", role: "creator" });
  });

  test("rejects an invalid email", async () => {
    const t = convexTest(schema, modules);
    await expect(t.mutation(api.waitlist.join, { email: "not-an-email", role: "brand" })).rejects.toThrow();
  });
});
