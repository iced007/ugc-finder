import { httpRouter } from "convex/server";
import { Webhook } from "svix";

import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { clerkUserFields, type ClerkUserData } from "./clerk";

type ClerkEvent = { type: string; data: ClerkUserData };

const http = httpRouter();

/** Clerk `user.*` webhook, checked with svix and `CLERK_WEBHOOK_SECRET`. */
http.route({
  path: "/clerk-webhook",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const secret = process.env.CLERK_WEBHOOK_SECRET;

    if (secret === undefined || secret === "") {
      console.error("CLERK_WEBHOOK_SECRET is not set.");
      return new Response("Webhook is not configured", { status: 500 });
    }

    const payload = await request.text();
    let event: ClerkEvent;

    try {
      // Throws when the signature or timestamp is wrong.
      new Webhook(secret).verify(payload, {
        "svix-id": request.headers.get("svix-id") ?? "",
        "svix-timestamp": request.headers.get("svix-timestamp") ?? "",
        "svix-signature": request.headers.get("svix-signature") ?? "",
      });
      event = JSON.parse(payload) as ClerkEvent;
    } catch {
      return new Response("Invalid signature", { status: 400 });
    }

    switch (event.type) {
      case "user.created":
      case "user.updated":
        await ctx.runMutation(
          internal.clerk.upsertFromClerk,
          clerkUserFields(event.data),
        );
        break;
      case "user.deleted":
        if (typeof event.data.id === "string") {
          await ctx.runMutation(internal.clerk.deleteFromClerk, {
            clerkId: event.data.id,
          });
        }
        break;
      default:
        // Other events are not used.
        break;
    }

    return new Response(null, { status: 200 });
  }),
});

export default http;
