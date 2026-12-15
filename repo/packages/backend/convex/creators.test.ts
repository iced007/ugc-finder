/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, test } from "vitest";

import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

async function addCreator(
  t: ReturnType<typeof convexTest>,
  displayName: string,
  approved: boolean,
) {
  return t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", { role: "creator" });
    return ctx.db.insert("creatorProfiles", {
      userId,
      displayName,
      bio: "I make videos.",
      categories: ["beauty"],
      pricePerVideo: 1000,
      socialAccounts: [],
      approvedByAdmin: approved,
    });
  });
}

test("listForSitemap returns approved profile IDs only, and nothing else", async () => {
  const t = convexTest(schema, modules);
  const approved = await addCreator(t, "Rima Akter", true);
  await addCreator(t, "Hidden Creator", false);

  const result = await t.query(api.creators.listForSitemap, {});

  expect(result).toEqual([{ profileId: approved }]);
});
