// Limits, timers and money rules. Plain TypeScript so client code can import it.
// See docs/v2/tech-stack.md section 4.

export const PRICE_MIN_TAKA = 500;
export const PRICE_MAX_TAKA = 100000;
export const MAX_SOCIAL_ACCOUNTS = 4;

export const SAMPLE_MAX_BYTES = 100 * 1024 * 1024;
export const SAMPLE_MAX_SECONDS = 90;
export const SAMPLE_CONTENT_TYPES = ["video/mp4", "video/quicktime"] as const;
export const MAX_SAMPLES_PER_CREATOR = 6;
// The creator's optional name for a sample.
export const SAMPLE_TITLE_MAX_CHARS = 60;

// Order videos. Types are SAMPLE_CONTENT_TYPES.
export const DELIVERY_MAX_BYTES = 300 * 1024 * 1024;
export const DELIVERY_MAX_SECONDS = 180;
// Delivery notes, revision feedback, dispute reasons and order notes.
export const ORDER_TEXT_MAX_CHARS = 1000;

export const UPLOAD_URL_TTL_SECONDS = 600;
export const PLAYBACK_URL_TTL_SECONDS = 300;

// Must be more than UPLOAD_URL_TTL_SECONDS, or a live upload could be removed.
export const SAMPLE_PENDING_MAX_AGE_SECONDS = 3600;
export const SAMPLE_CLEANUP_INTERVAL_MINUTES = 60;
export const SAMPLE_CLEANUP_BATCH_SIZE = 50;

// Same rule for deliveries: more than UPLOAD_URL_TTL_SECONDS.
export const DELIVERY_PENDING_MAX_AGE_SECONDS = 3600;
export const DELIVERY_CLEANUP_INTERVAL_MINUTES = 60;
export const DELIVERY_CLEANUP_BATCH_SIZE = 50;

export const DIRECTORY_PAGE_SIZE = 12;
export const DIRECTORY_SCAN_LIMIT = 500;
// Most approved creator pages listed in sitemap.xml (S.2).
export const SITEMAP_MAX_CREATORS = 5000;
// Directory filter choices (V.9): price chips in taka (limits included) and
// the minimum follower counts.
export const PRICE_FILTER_BANDS: readonly {
  label: string;
  min?: number;
  max?: number;
}[] = [
  { label: "Up to ৳2,000", max: 2000 },
  { label: "৳2,000–5,000", min: 2000, max: 5000 },
  { label: "৳5,000+", min: 5000 },
];
export const FOLLOWER_FILTER_OPTIONS = [
  1000, 5000, 10000, 20000, 40000, 80000, 100000,
] as const;

export const BRIEF_TITLE_MAX_CHARS = 80;
export const BRIEF_TEXT_MAX_CHARS = 2000;
export const MAX_REFERENCE_LINKS = 5;
export const BRIEF_MIN_LEAD_DAYS = 3;
export const BRIEF_MAX_LEAD_DAYS = 60;
export const DECLARED_VALUE_MAX_TAKA = 50000;

export const PLATFORM_FEE_PERCENT = 20;
export const UPFRONT_PERCENT = 50;

export const ACCEPT_WINDOW_HOURS = 24;
/** Price offers (NP.2): hours to answer an offer or counter, counters per side, hours to pay an agreed offer. */
export const OFFER_REPLY_HOURS = 24;
export const OFFER_MAX_COUNTERS = 3;
export const PAY_WINDOW_HOURS = 24;
/** Days a brand may give for the first draft (`briefs.draftDays`). */
export const DRAFT_DAYS_MIN = 1;
export const DRAFT_DAYS_MAX = 30;
/** Draft days for a brief saved without `draftDays`. */
export const DRAFT_DAYS_DEFAULT = 7;
/** Hours from `revision_requested` to the new version (Timers 01). */
export const REVISION_DUE_HOURS = 20;
/** Hours from `draft_approved` to the post link; no extensions (Timers 01). */
export const POST_DUE_HOURS = 25;
/** Extra time a creator may ask for and a brand may give (Timers 01). */
export const EXTENSION_CHOICES_HOURS = [12, 24, 48, 72] as const;
/** Characters in a creator's request for more time. */
export const EXTENSION_NOTE_MAX = 300;
export const MAX_FREE_REVISIONS = 1;
export const SHIPMENT_TEXT_MAX_CHARS = 60;
export const RECEIPT_GRACE_HOURS = 24;
export const STAY_UP_DAYS = 14;
// How long the brand has to review a draft or delivered video before it is
// approved for it (48 hours), and the days after the start on which it is
// reminded (about 24 and 40 hours).
export const AUTO_APPROVE_DAYS = 2;
export const AUTO_APPROVE_REMINDER_DAYS = [1, 40 / 24] as const;

// Screenshots that prove a post.
export const PROOF_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export const PROOF_MAX_BYTES = 5 * 1024 * 1024;
// Brand logos and creator photos (BP.7, BP.8). Types are PROOF_CONTENT_TYPES.
export const PROFILE_IMAGE_MAX_BYTES = 1024 * 1024;
export const MAX_PROOF_IMAGES = 3;

export const MAX_NOTES_PER_ORDER = 200;

// In-app notifications: rows in the list, and the unread count shown before
// it reads "9+".
export const NOTIFICATION_LIST_SIZE = 20;
export const NOTIFICATION_UNREAD_CAP = 9;
// How often decision reminders are checked, and orders read per status a run.
export const REMINDER_CRON_MINUTES = 60;
export const REMINDER_BATCH_SIZE = 100;

// Rows per page in admin lists.
export const ADMIN_PAGE_SIZE = 20;
// Ledger totals ranges, in days. "All time" is the default.
export const LEDGER_RANGE_DAYS = [7, 30] as const;

export const USERNAME_MIN_CHARS = 3;
export const USERNAME_MAX_CHARS = 30;

// Brand and creator profile text.
export const BUSINESS_NAME_MIN_CHARS = 2;
export const BUSINESS_NAME_MAX_CHARS = 80;
export const DISPLAY_NAME_MIN_CHARS = 2;
export const DISPLAY_NAME_MAX_CHARS = 80;
export const BIO_MAX_CHARS = 1000;
// Creator shipping address, one text field (BP.5).
export const SHIPPING_ADDRESS_MAX_CHARS = 300;

// Demo data (7.1a). Seed users' usernames start with this prefix; seed samples
// are the owner's R2 objects samples/seed/1.mp4 to SEED_SAMPLE_COUNT.mp4.
export const SEED_USERNAME_PREFIX = "demo_";
export const SEED_SAMPLE_COUNT = 6;

// Watermarked previews (7.4a), made in the creator's browser. Height in pixels,
// bitrates in bits per second. The first type the browser can record is used.
export const PREVIEW_MAX_HEIGHT = 480;
export const PREVIEW_VIDEO_BITRATE = 800000;
export const PREVIEW_AUDIO_BITRATE = 64000;
export const PREVIEW_CONTENT_TYPES = ["video/mp4", "video/webm"] as const;
export const PREVIEW_MAX_BYTES = 40 * 1024 * 1024;

// Ratings (7.5a): whole stars. On-time and revision rates stay hidden until a
// creator has this many delivered or missed orders.
export const RATING_MIN = 1;
export const RATING_MAX = 5;
export const TRACK_RECORD_MIN_ORDERS = 3;

// Campaigns (10.1). Money is whole taka; the price limits apply to the fixed
// price, the bonus and the max price each.
export const CAMPAIGN_PRICE_MIN_TAKA = 500;
export const CAMPAIGN_PRICE_MAX_TAKA = 100000;
export const CAMPAIGN_PAY_DAYS_MIN = 7;
export const CAMPAIGN_PAY_DAYS_MAX = 60;
// Creators per campaign.
export const CAMPAIGN_MIN_SLOTS = 3;
export const CAMPAIGN_MAX_SLOTS = 20;
export const CAMPAIGN_VIEW_TARGET_MIN = 1000;
export const CAMPAIGN_VIEW_TARGET_MAX = 10000000;
export const CAMPAIGN_RATE_PER_1K_MIN_TAKA = 10;
export const CAMPAIGN_RATE_PER_1K_MAX_TAKA = 1000;
// Fixed price campaigns: the form warns (but allows saving) when the fixed
// price pays less than this per pay day, before the platform fee.
export const CAMPAIGN_DAILY_WARN_TAKA = 10;

// Applications (10.4): open campaigns per page for creators, applications per
// creator in any 24 hours, and the pitch length.
export const CAMPAIGN_PAGE_SIZE = 12;
export const MAX_APPLICATIONS_PER_DAY = 10;
export const APPLICATION_PITCH_MAX_CHARS = 500;

// Wallet (10.10): the balance a creator needs before withdrawing it all.
export const WITHDRAW_MIN_TAKA = 1000;

// Payouts (W.1): days an admin has to pay a requested withdrawal before it is
// flagged overdue, and the longest reject note in characters.
export const PAYOUT_DUE_DAYS = 7;
export const PAYOUT_NOTE_MAX = 300;

// Ranks (10.12): completed orders needed for ranks 1 to 5. Under the first is "New".
export const RANK_THRESHOLDS = [10, 20, 40, 80, 160] as const;

// Suggested creators (10.14): top matches shown per campaign, and approved
// profiles scanned to find them.
export const CAMPAIGN_SUGGESTION_COUNT = 6;
export const CAMPAIGN_SUGGESTION_SCAN_LIMIT = 500;
