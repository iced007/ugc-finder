/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as applications from "../applications.js";
import type * as auth from "../auth.js";
import type * as brandLogo from "../brandLogo.js";
import type * as brandProfiles from "../brandProfiles.js";
import type * as briefs from "../briefs.js";
import type * as campaignOrders from "../campaignOrders.js";
import type * as campaignSuggestions from "../campaignSuggestions.js";
import type * as campaigns from "../campaigns.js";
import type * as creatorPhoto from "../creatorPhoto.js";
import type * as creatorProfiles from "../creatorProfiles.js";
import type * as creators from "../creators.js";
import type * as crons from "../crons.js";
import type * as dashboard from "../dashboard.js";
import type * as deliveries from "../deliveries.js";
import type * as deliveryActions from "../deliveryActions.js";
import type * as earnings from "../earnings.js";
import type * as extensions from "../extensions.js";
import type * as lib_accounts from "../lib/accounts.js";
import type * as lib_brandProfile from "../lib/brandProfile.js";
import type * as lib_briefTemplates from "../lib/briefTemplates.js";
import type * as lib_campaignTerms from "../lib/campaignTerms.js";
import type * as lib_config from "../lib/config.js";
import type * as lib_couriers from "../lib/couriers.js";
import type * as lib_creatorProfile from "../lib/creatorProfile.js";
import type * as lib_ledger from "../lib/ledger.js";
import type * as lib_notify from "../lib/notify.js";
import type * as lib_orderRules from "../lib/orderRules.js";
import type * as lib_orderTurn from "../lib/orderTurn.js";
import type * as lib_r2 from "../lib/r2.js";
import type * as lib_ranks from "../lib/ranks.js";
import type * as lib_roles from "../lib/roles.js";
import type * as lib_seedData from "../lib/seedData.js";
import type * as lib_trackRecord from "../lib/trackRecord.js";
import type * as lib_validation from "../lib/validation.js";
import type * as messages from "../messages.js";
import type * as notifications from "../notifications.js";
import type * as orderMachine from "../orderMachine.js";
import type * as orderTimers from "../orderTimers.js";
import type * as orders from "../orders.js";
import type * as posts from "../posts.js";
import type * as r2Check from "../r2Check.js";
import type * as ratings from "../ratings.js";
import type * as sampleActions from "../sampleActions.js";
import type * as samples from "../samples.js";
import type * as seed from "../seed.js";
import type * as shipments from "../shipments.js";
import type * as users from "../users.js";
import type * as waitlist from "../waitlist.js";
import type * as wallet from "../wallet.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  applications: typeof applications;
  auth: typeof auth;
  brandLogo: typeof brandLogo;
  brandProfiles: typeof brandProfiles;
  briefs: typeof briefs;
  campaignOrders: typeof campaignOrders;
  campaignSuggestions: typeof campaignSuggestions;
  campaigns: typeof campaigns;
  creatorPhoto: typeof creatorPhoto;
  creatorProfiles: typeof creatorProfiles;
  creators: typeof creators;
  crons: typeof crons;
  dashboard: typeof dashboard;
  deliveries: typeof deliveries;
  deliveryActions: typeof deliveryActions;
  earnings: typeof earnings;
  extensions: typeof extensions;
  "lib/accounts": typeof lib_accounts;
  "lib/brandProfile": typeof lib_brandProfile;
  "lib/briefTemplates": typeof lib_briefTemplates;
  "lib/campaignTerms": typeof lib_campaignTerms;
  "lib/config": typeof lib_config;
  "lib/couriers": typeof lib_couriers;
  "lib/creatorProfile": typeof lib_creatorProfile;
  "lib/ledger": typeof lib_ledger;
  "lib/notify": typeof lib_notify;
  "lib/orderRules": typeof lib_orderRules;
  "lib/orderTurn": typeof lib_orderTurn;
  "lib/r2": typeof lib_r2;
  "lib/ranks": typeof lib_ranks;
  "lib/roles": typeof lib_roles;
  "lib/seedData": typeof lib_seedData;
  "lib/trackRecord": typeof lib_trackRecord;
  "lib/validation": typeof lib_validation;
  messages: typeof messages;
  notifications: typeof notifications;
  orderMachine: typeof orderMachine;
  orderTimers: typeof orderTimers;
  orders: typeof orders;
  posts: typeof posts;
  r2Check: typeof r2Check;
  ratings: typeof ratings;
  sampleActions: typeof sampleActions;
  samples: typeof samples;
  seed: typeof seed;
  shipments: typeof shipments;
  users: typeof users;
  waitlist: typeof waitlist;
  wallet: typeof wallet;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authPassword: import("@convex-dev/auth/components/password/_generated/component.js").ComponentApi<"authPassword">;
  authUsername: import("@convex-dev/auth/components/username/_generated/component.js").ComponentApi<"authUsername">;
  authEmail: import("@convex-dev/auth/components/email/_generated/component.js").ComponentApi<"authEmail">;
  resend: import("@convex-dev/resend/_generated/component.js").ComponentApi<"resend">;
  authGoogle: import("@convex-dev/auth/components/google/_generated/component.js").ComponentApi<"authGoogle">;
};
