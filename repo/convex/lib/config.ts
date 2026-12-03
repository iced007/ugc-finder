// Limits, timers and money rules. Plain TypeScript so client code can import it.
// See docs/v2/tech-stack.md section 4.

export const PRICE_MIN_TAKA = 500;
export const PRICE_MAX_TAKA = 100000;
export const MAX_SOCIAL_ACCOUNTS = 4;

export const SAMPLE_MAX_BYTES = 100 * 1024 * 1024;
export const SAMPLE_MAX_SECONDS = 90;
export const SAMPLE_CONTENT_TYPES = ["video/mp4", "video/quicktime"] as const;
export const MAX_SAMPLES_PER_CREATOR = 6;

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

export const DIRECTORY_PAGE_SIZE = 12;
export const DIRECTORY_SCAN_LIMIT = 500;

export const BRIEF_TITLE_MAX_CHARS = 80;
export const BRIEF_TEXT_MAX_CHARS = 2000;
export const MAX_REFERENCE_LINKS = 5;
export const BRIEF_MIN_LEAD_DAYS = 3;
export const BRIEF_MAX_LEAD_DAYS = 60;
export const DECLARED_VALUE_MAX_TAKA = 50000;

export const PLATFORM_FEE_PERCENT = 20;
export const UPFRONT_PERCENT = 50;

export const ACCEPT_WINDOW_HOURS = 48;
export const MIN_DELIVERY_DAYS = 3;
export const MAX_FREE_REVISIONS = 2;
export const SHIPMENT_TEXT_MAX_CHARS = 60;
export const RECEIPT_GRACE_HOURS = 24;
export const STAY_UP_DAYS = 14;
// How long the brand has before a decision is made for it, and the days after
// the start on which it is reminded.
export const AUTO_APPROVE_DAYS = 7;
export const AUTO_APPROVE_REMINDER_DAYS = [3, 6] as const;

// Screenshots that prove a post.
export const PROOF_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export const PROOF_MAX_BYTES = 5 * 1024 * 1024;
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

// Ranks (10.12): completed orders needed for ranks 1 to 5. Under the first is "New".
export const RANK_THRESHOLDS = [10, 20, 40, 80, 160] as const;

// Suggested creators (10.14): top matches shown per campaign, and approved
// profiles scanned to find them.
export const CAMPAIGN_SUGGESTION_COUNT = 6;
export const CAMPAIGN_SUGGESTION_SCAN_LIMIT = 500;
