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

// SSLCommerz posts a form to these routes (P.3). A post is never trusted by
// itself: only `payments.confirm` (the validation API) can mark a payment paid.

type SslcommerzRoute = "ipn" | "success" | "fail" | "cancel";

const BROWSER_RESULT = {
  success: "success",
  fail: "failed",
  cancel: "cancelled",
} as const;

async function readForm(request: Request) {
  try {
    return new URLSearchParams(await request.text());
  } catch {
    return new URLSearchParams();
  }
}

function seeOther(location: string) {
  return new Response(null, { status: 303, headers: { Location: location } });
}

function sslcommerzHandler(route: SslcommerzRoute) {
  return httpAction(async (ctx, request) => {
    const form = await readForm(request);
    const tranId = form.get("tran_id") ?? "";
    const valId = form.get("val_id");
    const siteUrl = process.env.SITE_URL;

    const orderId = tranId
      ? await ctx.runQuery(internal.payments.orderIdForTran, { tranId })
      : null;

    if (orderId !== null) {
      try {
        if (route === "ipn" || route === "success") {
          if (valId) {
            await ctx.runAction(internal.payments.confirm, { tranId, valId });
          }
        } else {
          await ctx.runMutation(internal.payments.markClosed, {
            tranId,
            status: route === "fail" ? "failed" : "cancelled",
          });
        }
      } catch (error) {
        console.error(`SSLCommerz ${route} handling failed`, tranId, error);
      }
    }

    if (route === "ipn") {
      return new Response("OK", { status: 200 });
    }

    if (!siteUrl) {
      console.error("SITE_URL is not set.");
      return new Response("Site URL is not configured", { status: 500 });
    }

    return seeOther(
      orderId === null
        ? `${siteUrl}/brand/orders`
        : `${siteUrl}/brand/orders/${orderId}?payment=${BROWSER_RESULT[route]}`,
    );
  });
}

for (const route of ["ipn", "success", "fail", "cancel"] as const) {
  http.route({
    path: `/sslcommerz/${route}`,
    method: "POST",
    handler: sslcommerzHandler(route),
  });
}

export default http;
