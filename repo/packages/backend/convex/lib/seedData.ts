// Made-up demo people for the seed script (7.1a). Plain data only.
// Usernames here have no prefix; seed.ts adds SEED_USERNAME_PREFIX.

export type SeedCreator = {
  username: string;
  displayName: string;
  bio: string;
  categories: string[];
  pricePerVideo: number;
  socialAccounts: {
    platform: string;
    pageUrl: string;
    followerCount: number;
    avgViews: number;
  }[];
  approved: boolean;
};

export type SeedBrand = {
  username: string;
  businessName: string;
  facebookPageUrl: string;
  category: string;
};

// The owner's seed MP4s are short; the server cannot read their length.
export const SEED_SAMPLE_SECONDS = 30;
// Sample rows per demo creator, shared out in turn from the seed objects.
export const SEED_SAMPLES_PER_CREATOR = 2;

export const SEED_CREATORS: SeedCreator[] = [
  {
    username: "nusrat_eats",
    displayName: "Nusrat Jahan",
    bio: "Street food and home cooking around Old Dhaka. Honest first bites.",
    categories: ["food"],
    pricePerVideo: 2500,
    socialAccounts: [
      {
        platform: "facebook",
        pageUrl: "https://example.com/nusrat-eats",
        followerCount: 48000,
        avgViews: 12000,
      },
      {
        platform: "instagram",
        pageUrl: "https://example.com/nusrat-eats-ig",
        followerCount: 15000,
        avgViews: 5000,
      },
    ],
    approved: true,
  },
  {
    username: "tanvir_tech",
    displayName: "Tanvir Hossain",
    bio: "Phone and gadget unboxings in Bangla, filmed in Chattogram.",
    categories: ["gadgets"],
    pricePerVideo: 4000,
    socialAccounts: [
      {
        platform: "youtube",
        pageUrl: "https://example.com/tanvir-tech",
        followerCount: 92000,
        avgViews: 30000,
      },
    ],
    approved: true,
  },
  {
    username: "farhana_glow",
    displayName: "Farhana Akter",
    bio: "Skincare routines for humid weather and budget makeup looks.",
    categories: ["beauty", "fashion"],
    pricePerVideo: 3000,
    socialAccounts: [
      {
        platform: "instagram",
        pageUrl: "https://example.com/farhana-glow",
        followerCount: 36000,
        avgViews: 9000,
      },
      {
        platform: "tiktok",
        pageUrl: "https://example.com/farhana-glow-tt",
        followerCount: 61000,
        avgViews: 20000,
      },
    ],
    approved: true,
  },
  {
    username: "rafi_style",
    displayName: "Rafiul Islam",
    bio: "Panjabi, sneakers and everyday menswear from Dhaka markets.",
    categories: ["fashion"],
    pricePerVideo: 1800,
    socialAccounts: [
      {
        platform: "facebook",
        pageUrl: "https://example.com/rafi-style",
        followerCount: 22000,
        avgViews: 6000,
      },
    ],
    approved: true,
  },
  {
    username: "maliha_mom",
    displayName: "Maliha Rahman",
    bio: "New mother in Sylhet sharing baby products that actually help.",
    categories: ["baby"],
    pricePerVideo: 2200,
    socialAccounts: [
      {
        platform: "facebook",
        pageUrl: "https://example.com/maliha-mom",
        followerCount: 30000,
        avgViews: 8000,
      },
    ],
    approved: true,
  },
  {
    username: "sabbir_bites",
    displayName: "Sabbir Ahmed",
    bio: "Cafe and restaurant reviews across Dhaka, Rajshahi and Khulna.",
    categories: ["food", "gadgets"],
    pricePerVideo: 6000,
    socialAccounts: [
      {
        platform: "tiktok",
        pageUrl: "https://example.com/sabbir-bites",
        followerCount: 120000,
        avgViews: 45000,
      },
      {
        platform: "instagram",
        pageUrl: "https://example.com/sabbir-bites-ig",
        followerCount: 40000,
        avgViews: 11000,
      },
    ],
    approved: true,
  },
  {
    username: "anika_looks",
    displayName: "Anika Chowdhury",
    bio: "Saree draping and festive makeup tutorials.",
    categories: ["beauty"],
    pricePerVideo: 1500,
    socialAccounts: [
      {
        platform: "instagram",
        pageUrl: "https://example.com/anika-looks",
        followerCount: 9000,
        avgViews: 2500,
      },
    ],
    approved: false,
  },
  {
    username: "imran_unbox",
    displayName: "Imran Kabir",
    bio: "Kitchen gadgets and small appliances, tested at home.",
    categories: ["gadgets", "food"],
    pricePerVideo: 1200,
    socialAccounts: [
      {
        platform: "facebook",
        pageUrl: "https://example.com/imran-unbox",
        followerCount: 5000,
        avgViews: 1500,
      },
    ],
    approved: false,
  },
];

export const SEED_BRANDS: SeedBrand[] = [
  {
    username: "shapla_foods",
    businessName: "Shapla Foods",
    facebookPageUrl: "https://example.com/shapla-foods",
    category: "food",
  },
  {
    username: "nodi_skincare",
    businessName: "Nodi Skincare",
    facebookPageUrl: "https://example.com/nodi-skincare",
    category: "beauty",
  },
  {
    username: "bornali_fashion",
    businessName: "Bornali Fashion House",
    facebookPageUrl: "https://example.com/bornali-fashion",
    category: "fashion",
  },
  {
    username: "khoka_baby",
    businessName: "Khoka Baby Care",
    facebookPageUrl: "https://example.com/khoka-baby",
    category: "baby",
  },
];

// Demo orders (7.1b). Each gets its own brief (product type `none`) and is
// walked from `draft` to `target` through the order state machine.
export type SeedOrder = {
  title: string;
  product: string;
  goals: string;
  tone: string;
  requirements: string;
  orderType: "post_on_page" | "deliver_to_brand";
  target:
    | "awaiting_payment"
    | "paid_in_escrow"
    | "in_progress"
    | "draft_submitted"
    | "posted"
    | "live_period"
    | "completed"
    | "paid_out";
  platform: "facebook" | "instagram" | "tiktok" | "youtube";
};

// Seed briefs start with this, so seed:clear can find them on any brand.
export const SEED_BRIEF_TITLE_PREFIX = "Demo: ";
// Days from now to each seed brief's deadline.
export const SEED_BRIEF_LEAD_DAYS = 14;

export const SEED_ORDERS: SeedOrder[] = [
  {
    title: "Demo: Mango pickle taste test",
    product: "Homemade mango achar, 400 g jar",
    goals: "Show the pickle with rice and dal at a family meal.",
    tone: "Warm and homely",
    requirements: "Say the brand name once. Show the jar label clearly.",
    orderType: "post_on_page",
    target: "awaiting_payment",
    platform: "facebook",
  },
  {
    title: "Demo: Sunscreen for rainy season",
    product: "SPF 50 gel sunscreen, 50 ml",
    goals: "Explain why it does not feel sticky in humid weather.",
    tone: "Friendly and honest",
    requirements: "Apply it on camera. Under 60 seconds.",
    orderType: "post_on_page",
    target: "paid_in_escrow",
    platform: "instagram",
  },
  {
    title: "Demo: Eid panjabi lookbook",
    product: "Cotton panjabi, three colours",
    goals: "Show three outfits for Eid day.",
    tone: "Festive",
    requirements: "Show the fabric close up. Mention the sizes.",
    orderType: "post_on_page",
    target: "in_progress",
    platform: "tiktok",
  },
  {
    title: "Demo: Baby lotion first impressions",
    product: "Mild baby lotion, 200 ml",
    goals: "Share a gentle night-time routine.",
    tone: "Calm and caring",
    requirements: "No medical claims.",
    orderType: "post_on_page",
    target: "draft_submitted",
    platform: "facebook",
  },
  {
    title: "Demo: Instant noodles cook-off",
    product: "Spicy chicken instant noodles",
    goals: "Cook it two ways in under five minutes.",
    tone: "Fun and fast",
    requirements: "Show the pack at the start and the end.",
    orderType: "post_on_page",
    target: "posted",
    platform: "tiktok",
  },
  {
    title: "Demo: Lipstick swatches",
    product: "Matte lipstick, six shades",
    goals: "Swatch every shade in daylight.",
    tone: "Bright and clear",
    requirements: "Natural light only. Name each shade.",
    orderType: "post_on_page",
    target: "live_period",
    platform: "instagram",
  },
  {
    title: "Demo: Power bank unboxing",
    product: "20000 mAh power bank",
    goals: "Unbox and charge two phones at once.",
    tone: "Practical",
    requirements: "Show the ports and the charging speed.",
    orderType: "post_on_page",
    target: "completed",
    platform: "youtube",
  },
  {
    title: "Demo: Shop video for our page",
    product: "Cotton saree collection",
    goals: "A video the brand posts on its own page.",
    tone: "Elegant",
    requirements: "Vertical video, no music.",
    orderType: "deliver_to_brand",
    target: "paid_out",
    platform: "facebook",
  },
];
