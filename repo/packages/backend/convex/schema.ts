import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const orderStatus = v.union(
  v.literal("draft"),
  // A direct hire's price offer, before payment (NP.2).
  v.literal("offered"),
  v.literal("awaiting_payment"),
  v.literal("paid_in_escrow"),
  v.literal("awaiting_shipment"),
  v.literal("shipped"),
  v.literal("received"),
  v.literal("in_progress"),
  v.literal("draft_submitted"),
  v.literal("revision_requested"),
  v.literal("draft_approved"),
  v.literal("posted"),
  v.literal("live_period"),
  v.literal("completed"),
  v.literal("delivered"),
  v.literal("approved"),
  v.literal("paid_out"),
  v.literal("declined"),
  v.literal("cancelled"),
  v.literal("expired"),
  v.literal("disputed"),
  v.literal("refunded"),
  v.literal("removed_early"),
);

export const orderActor = v.union(
  v.literal("brand"),
  v.literal("creator"),
  v.literal("admin"),
  v.literal("system"),
);

const trackingStage = v.union(
  v.literal("picked_up"),
  v.literal("in_transit"),
  v.literal("out_for_delivery"),
  v.literal("delivered"),
);

// Campaign pay models (10.1). See docs/v2/tech-stack.md section 7.
export const payModel = v.union(
  v.literal("fixed_bonus"),
  v.literal("pay_per_view"),
);

// Where a creator's withdrawals go (BP.6). Same literals as PAYOUT_METHODS
// in lib/validation.ts.
export const payoutMethod = v.union(
  v.literal("bkash"),
  v.literal("nagad"),
  v.literal("rocket"),
);

// A creator's preferred campaign pay model (10.3). Missing means "either".
export const preferredPayModel = v.union(
  v.literal("fixed_bonus"),
  v.literal("pay_per_view"),
  v.literal("either"),
);

// Whole taka and whole views. Checked by checkTerms in lib/campaignTerms.ts.
export const campaignTerms = v.object({
  payDays: v.number(),
  viewTarget: v.optional(v.number()),
  fixedPrice: v.optional(v.number()),
  bonus: v.optional(v.number()),
  maxPrice: v.optional(v.number()),
  ratePer1k: v.optional(v.number()),
});

export default defineSchema({
  users: defineTable({
    role: v.optional(
      v.union(v.literal("creator"), v.literal("brand"), v.literal("admin")),
    ),
    // Unique handle. Legacy accounts copy it from the username component.
    username: v.optional(v.string()),
    // Verified address, copied from the auth email component.
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    // The linked Clerk user ID, set by the Clerk webhook (convex/clerk.ts).
    clerkId: v.optional(v.string()),
  })
    .index("by_username", ["username"])
    .index("by_clerkId", ["clerkId"])
    .index("by_role", ["role"]),
  creatorProfiles: defineTable({
    userId: v.id("users"),
    displayName: v.string(),
    bio: v.string(),
    categories: v.array(v.string()),
    pricePerVideo: v.number(),
    socialAccounts: v.array(
      v.object({
        platform: v.string(),
        pageUrl: v.string(),
        followerCount: v.number(),
        avgViews: v.number(),
      }),
    ),
    approvedByAdmin: v.boolean(),
    // Whole numbers rebuilt from closed orders (7.5a). Missing means all 0.
    trackRecord: v.optional(
      v.object({
        finished: v.number(),
        delivered: v.number(),
        missed: v.number(),
        revised: v.number(),
        ratingCount: v.number(),
        ratingSum: v.number(),
      }),
    ),
    // Missing means "either" (10.3).
    preferredPayModel: v.optional(preferredPayModel),
    // Completed and paid-out orders (10.12). Missing means 0.
    completedOrders: v.optional(v.number()),
    // Private: only the creator's own getMine and admin queries return these,
    // and shipments.getForOrder to the order's brand from accept to receipt.
    contactPhone: v.optional(v.string()),
    shippingAddress: v.optional(v.string()),
    // Private: set by wallet.setPayout; the wallet shows it masked (BP.6).
    payoutMethod: v.optional(payoutMethod),
    payoutNumber: v.optional(v.string()),
    // R2 key creators/<userId>/photo/<uuid>.<ext> (BP.8). Signed URLs only.
    photoKey: v.optional(v.string()),
  })
    .index("by_user", ["userId"])
    .index("by_approved", ["approvedByAdmin"])
    .searchIndex("search_name", {
      searchField: "displayName",
      filterFields: ["approvedByAdmin"],
    }),
  brandProfiles: defineTable({
    userId: v.id("users"),
    businessName: v.string(),
    facebookPageUrl: v.optional(v.string()),
    instagramUrl: v.optional(v.string()),
    tiktokUrl: v.optional(v.string()),
    youtubeUrl: v.optional(v.string()),
    category: v.string(),
    // Private: only the brand's own getMine and admin queries return these.
    brandEmail: v.optional(v.string()),
    contactPhone: v.optional(v.string()),
    // R2 key brands/<userId>/logo/<uuid>.<ext> (BP.7). Signed URLs only.
    logoKey: v.optional(v.string()),
  })
    .index("by_user", ["userId"])
    .searchIndex("search_name", { searchField: "businessName" }),
  sampleVideos: defineTable({
    creatorId: v.id("users"),
    title: v.optional(v.string()),
    key: v.string(),
    contentType: v.string(),
    sizeBytes: v.number(),
    durationSeconds: v.number(),
    status: v.union(v.literal("pending"), v.literal("ready")),
    // Missing means approved: samples uploaded before reviews stay public.
    reviewStatus: v.optional(
      v.union(
        v.literal("pending"),
        v.literal("approved"),
        v.literal("declined"),
      ),
    ),
    createdAt: v.number(),
  })
    .index("by_creator", ["creatorId"])
    .index("by_status_and_createdAt", ["status", "createdAt"])
    .index("by_review", ["reviewStatus", "status"]),
  briefs: defineTable({
    brandId: v.id("users"),
    title: v.string(),
    product: v.string(),
    goals: v.string(),
    tone: v.string(),
    requirements: v.string(),
    referenceLinks: v.array(v.string()),
    deadline: v.number(),
    templateId: v.optional(v.string()),
    productType: v.union(
      v.literal("none"),
      v.literal("reimbursed"),
      v.literal("keep"),
      v.literal("return_required"),
    ),
    declaredValue: v.optional(v.number()),
    // Shown on open campaign cards (10.4, owner decision 2026-12-03).
    category: v.optional(v.string()),
    // Days for the first draft, counted from the start of work (Timers 01).
    draftDays: v.optional(v.number()),
    // The brand's starting offer in whole taka (NP.1); none means the
    // creator's own price. Campaign briefs never set it.
    price: v.optional(v.number()),
  }).index("by_brand", ["brandId"]),
  orders: defineTable({
    briefId: v.id("briefs"),
    brandId: v.id("users"),
    creatorId: v.id("users"),
    orderType: v.union(
      v.literal("post_on_page"),
      v.literal("deliver_to_brand"),
      v.literal("both"),
    ),
    price: v.number(),
    platformFee: v.number(),
    status: orderStatus,
    acceptDeadline: v.optional(v.number()),
    deliveryDeadline: v.optional(v.number()),
    autoApproveAt: v.optional(v.number()),
    revisionsUsed: v.number(),
    // Campaign orders (10.5). Missing payModel means a direct-hire order;
    // terms are copied at creation and never edited.
    campaignId: v.optional(v.id("campaigns")),
    payModel: v.optional(payModel),
    terms: v.optional(campaignTerms),
    // Timers 01: when the current revision or post step is due, and true once
    // both sides were warned that it is late.
    stepDueAt: v.optional(v.number()),
    stepOverdue: v.optional(v.boolean()),
    // Price offers (NP.2): who made the current offer, when the other side's
    // reply is due, counters used per side (missing means 0), when both
    // agreed, and when an agreed order must be paid.
    offerBy: v.optional(v.union(v.literal("brand"), v.literal("creator"))),
    offerExpiresAt: v.optional(v.number()),
    brandCounters: v.optional(v.number()),
    creatorCounters: v.optional(v.number()),
    agreedAt: v.optional(v.number()),
    payDeadline: v.optional(v.number()),
    // Timers 01 (T.4): the creator's request for more time, open only while
    // the order is still in `forStatus` since `requestedAt`.
    extensionRequest: v.optional(
      v.object({
        hours: v.number(),
        note: v.optional(v.string()),
        forStatus: v.union(
          v.literal("in_progress"),
          v.literal("revision_requested"),
        ),
        requestedAt: v.number(),
      }),
    ),
  })
    .index("by_brand", ["brandId"])
    .index("by_creator", ["creatorId"])
    .index("by_status", ["status"])
    .index("by_brief", ["briefId"])
    .index("by_campaign", ["campaignId"]),
  campaigns: defineTable({
    brandId: v.id("users"),
    briefId: v.id("briefs"),
    title: v.string(),
    platforms: v.array(v.union(v.literal("instagram"), v.literal("facebook"))),
    slots: v.number(),
    defaultPayModel: payModel,
    defaultTerms: campaignTerms,
    applyBy: v.number(),
    status: v.union(
      v.literal("open"),
      v.literal("closed"),
      v.literal("cancelled"),
    ),
    createdAt: v.number(),
  })
    .index("by_brand", ["brandId"])
    .index("by_status_and_applyBy", ["status", "applyBy"]),
  // A creator's application to an open campaign (10.4).
  applications: defineTable({
    campaignId: v.id("campaigns"),
    creatorId: v.id("users"),
    pitch: v.string(),
    sampleId: v.optional(v.id("sampleVideos")),
    status: v.union(
      v.literal("applied"),
      v.literal("accepted"),
      v.literal("rejected"),
      v.literal("withdrawn"),
    ),
    rejectNote: v.optional(v.string()),
    orderId: v.optional(v.id("orders")),
    createdAt: v.number(),
  })
    .index("by_campaign", ["campaignId"])
    .index("by_creator", ["creatorId"])
    .index("by_campaign_and_creator", ["campaignId", "creatorId"]),
  orderEvents: defineTable({
    orderId: v.id("orders"),
    from: orderStatus,
    to: orderStatus,
    actor: orderActor,
    createdAt: v.number(),
  })
    .index("by_order", ["orderId"])
    .index("by_actor", ["actor"]),
  shipments: defineTable({
    orderId: v.id("orders"),
    courier: v.union(
      v.literal("pathao"),
      v.literal("steadfast"),
      v.literal("redx"),
    ),
    trackingNumber: v.string(),
    // Pathao only, 11 digits.
    recipientPhone: v.optional(v.string()),
    // Steadfast only.
    trackingLink: v.optional(v.string()),
    stage: trackingStage,
    stages: v.array(v.object({ stage: trackingStage, at: v.number() })),
    shippedAt: v.number(),
    autoReceiveAt: v.optional(v.number()),
    problemReportedAt: v.optional(v.number()),
    receivedAt: v.optional(v.number()),
  }).index("by_order", ["orderId"]),
  // Wallet payouts (10.10, W.1): a row is a request an admin pays by hand,
  // then marks paid or rejected. The app moves no money. Rows from before W.1
  // are paid.
  withdrawals: defineTable({
    creatorId: v.id("users"),
    // Whole taka.
    amount: v.number(),
    status: v.union(
      v.literal("requested"),
      v.literal("paid"),
      v.literal("rejected"),
    ),
    createdAt: v.number(),
    // A copy at the time of the withdrawal (BP.6); missing on older rows.
    payoutMethod: v.optional(payoutMethod),
    payoutNumber: v.optional(v.string()),
    paidAt: v.optional(v.number()),
    paidBy: v.optional(v.id("users")),
    // The bKash, Nagad or Rocket transaction ID, upper-case (W.4).
    reference: v.optional(v.string()),
    rejectedAt: v.optional(v.number()),
    rejectNote: v.optional(v.string()),
  })
    .index("by_creator", ["creatorId"])
    .index("by_status", ["status"])
    // W.4: one transaction ID per withdrawal.
    .index("by_reference", ["reference"]),
  ledgerEntries: defineTable({
    orderId: v.id("orders"),
    type: v.union(
      v.literal("hold"),
      v.literal("release"),
      v.literal("fee"),
      v.literal("refund"),
    ),
    // Whole taka.
    amount: v.number(),
    createdAt: v.number(),
  })
    .index("by_order", ["orderId"])
    .index("by_type", ["type"]),
  // One SSLCommerz sandbox checkout session (P.1). Only a validation API
  // result can make it `paid`.
  payments: defineTable({
    orderId: v.id("orders"),
    brandId: v.id("users"),
    tranId: v.string(),
    // Whole taka.
    amount: v.number(),
    status: v.union(
      v.literal("pending"),
      v.literal("paid"),
      v.literal("failed"),
      v.literal("cancelled"),
      v.literal("review"),
      v.literal("needs_refund"),
    ),
    valId: v.optional(v.string()),
    bankTranId: v.optional(v.string()),
    riskLevel: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_tranId", ["tranId"])
    .index("by_order", ["orderId"]),
  deliveries: defineTable({
    orderId: v.id("orders"),
    originalKey: v.string(),
    // The watermarked copy made in the creator's browser (7.4b). Older rows
    // point to the same file as originalKey.
    previewKey: v.string(),
    // Counts ready rows only.
    version: v.number(),
    contentType: v.string(),
    sizeBytes: v.number(),
    durationSeconds: v.number(),
    status: v.union(v.literal("pending"), v.literal("ready")),
    notes: v.optional(v.string()),
    createdAt: v.number(),
    previewContentType: v.optional(v.string()),
    previewSizeBytes: v.optional(v.number()),
  })
    .index("by_order", ["orderId"])
    .index("by_status_and_createdAt", ["status", "createdAt"]),
  disputes: defineTable({
    orderId: v.id("orders"),
    openedBy: v.id("users"),
    // Where the order was, so an admin can send it back there (6.3).
    fromStatus: orderStatus,
    reason: v.string(),
    status: v.union(v.literal("open"), v.literal("resolved")),
    resolution: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_order", ["orderId"])
    .index("by_status", ["status"]),
  revisions: defineTable({
    orderId: v.id("orders"),
    // The version the brand asked to have changed.
    deliveryId: v.id("deliveries"),
    feedback: v.string(),
    createdAt: v.number(),
  }).index("by_order", ["orderId"]),
  posts: defineTable({
    orderId: v.id("orders"),
    platform: v.union(
      v.literal("facebook"),
      v.literal("instagram"),
      v.literal("tiktok"),
      v.literal("youtube"),
    ),
    postUrl: v.string(),
    postedAt: v.number(),
    // Screenshot keys in R2, as for the insights and removal keys below.
    proofKeys: v.array(v.string()),
    // Set when the post is confirmed.
    liveUntil: v.optional(v.number()),
    status: v.union(
      v.literal("live"),
      v.literal("removed_early"),
      v.literal("completed"),
    ),
    brandConfirmedAt: v.optional(v.number()),
    insightsKeys: v.optional(v.array(v.string())),
    insightsAt: v.optional(v.number()),
    removalKeys: v.optional(v.array(v.string())),
    // What the brand said is wrong. Older reports have none.
    removalReason: v.optional(v.string()),
    // When the brand reported it removed.
    removedAt: v.optional(v.number()),
    // An admin decides on a removal report.
    removalStatus: v.optional(
      v.union(
        v.literal("pending"),
        v.literal("approved"),
        v.literal("rejected"),
      ),
    ),
    removalRejectReason: v.optional(v.string()),
    removalReviewedAt: v.optional(v.number()),
    // Campaign posts (10.6). Missing source means "manual". For an "api" post
    // postUrl is the media permalink and proofKeys is [].
    source: v.optional(v.union(v.literal("manual"), v.literal("api"))),
    mediaExternalId: v.optional(v.string()),
    // Never goes down.
    views: v.optional(v.number()),
    lastSeenAt: v.optional(v.number()),
    missingChecks: v.optional(v.number()),
    nextCheckAt: v.optional(v.number()),
    aftercareUntil: v.optional(v.number()),
  })
    .index("by_order", ["orderId"])
    .index("by_removalStatus", ["removalStatus"])
    .index("by_nextCheckAt", ["nextCheckAt"]),
  // Notes between an order's brand and creator.
  messages: defineTable({
    orderId: v.id("orders"),
    senderId: v.id("users"),
    body: v.string(),
    createdAt: v.number(),
  }).index("by_order", ["orderId"]),
  // In-app only. A row is unread until readAt is set.
  notifications: defineTable({
    userId: v.id("users"),
    kind: v.union(
      v.literal("order_status"),
      v.literal("note"),
      v.literal("decision_reminder"),
      v.literal("profile_approved"),
      v.literal("sample_reviewed"),
      v.literal("step_overdue"),
      v.literal("extension_requested"),
      v.literal("extension_answered"),
      v.literal("payout"),
      v.literal("application_rejected"),
    ),
    campaignId: v.optional(v.id("campaigns")),
    orderId: v.optional(v.id("orders")),
    status: v.optional(orderStatus),
    actor: v.optional(orderActor),
    day: v.optional(v.number()),
    autoApproveAt: v.optional(v.number()),
    outcome: v.optional(
      v.union(
        v.literal("approved"),
        v.literal("declined"),
        v.literal("paid"),
        v.literal("rejected"),
      ),
    ),
    readAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_and_readAt", ["userId", "readAt"])
    .index("by_order_and_kind", ["orderId", "kind"]),
  // A brand's rating of a finished order. One per order.
  ratings: defineTable({
    orderId: v.id("orders"),
    brandId: v.id("users"),
    creatorId: v.id("users"),
    stars: v.number(),
    comment: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_order", ["orderId"])
    .index("by_creator", ["creatorId"]),
});
