// Words for the landing intro's speech bubbles. Every brand, handle and line
// is made up. Lengths are kept short so each line fits its bubble.

export type ChatWords = {
  initial: string;
  name: string;
  meta: string;
  text: string;
  chip?: string;
};

type City = "dhaka" | "chattogram" | "rajshahi" | "sylhet";
export type ChatSlot =
  City | "replyA" | "replyB" | "replyC" | "replyD" | "replyE";
export type Chats = Record<ChatSlot, ChatWords>;

type Gig = {
  name: string;
  place: string;
  text: string;
  chip: string;
  reply: string;
};

const GIGS: Record<City, Gig[]> = {
  dhaka: [
    {
      name: "Fuchka Lab",
      place: "Mirpur, Dhaka",
      text: "new fuchka flavour just dropped. need a 30 sec reel, who's up for it?",
      chip: "1 reel · Instagram",
      reply: "let me in on this, fuchka is literally my whole personality",
    },
    {
      name: "Kopi Corner",
      place: "Dhanmondi, Dhaka",
      text: "our cold coffee needs its main character moment. who wants in?",
      chip: "1 reel · Instagram",
      reply: "i run on cold coffee, i was made for this",
    },
    {
      name: "Pocket Gadgets",
      place: "Uttara, Dhaka",
      text: "new earbuds just landed. need a quick unboxing, who is free?",
      chip: "1 short · YouTube",
      reply: "my old earbuds gave up today, this is fate",
    },
  ],
  chattogram: [
    {
      name: "Nodi Threads",
      place: "Chattogram",
      text: "eid drop incoming. need 3 creators to style our new kurtis. anyone?",
      chip: "3 posts · TikTok",
      reply: "this is so me. sending my portfolio rn",
    },
    {
      name: "Dheu Beachwear",
      place: "Chattogram",
      text: "beach shoot vibes for our summer drop. who lives for the sea?",
      chip: "2 reels · Instagram",
      reply: "already packing for the beach ngl",
    },
    {
      name: "Mezban Meals",
      place: "Chattogram",
      text: "need someone to make our mezban beef look as good as it tastes",
      chip: "1 video · TikTok",
      reply: "i will film it. and i will eat it",
    },
  ],
  rajshahi: [
    {
      name: "Glow Gully",
      place: "Rajshahi",
      text: "honest grwm videos for our new sunscreen. no fake hype, just vibes",
      chip: "2 videos · TikTok",
      reply: "lowkey perfect for my page fr",
    },
    {
      name: "Aam Adda",
      place: "Rajshahi",
      text: "mango season is here. need a fun taste test video, who is game?",
      chip: "1 reel · Instagram",
      reply: "a mango gig? best day of my life",
    },
    {
      name: "Reshom Room",
      place: "Rajshahi",
      text: "show us how you would style a silk scarf three ways",
      chip: "1 reel · TikTok",
      reply: "three ways? i have ten, let me cook",
    },
  ],
  // Phone only, and gone before the replies start, so its replies are unused.
  sylhet: [
    {
      name: "Two Leaves Tea",
      place: "Sylhet",
      text: "got a gig: unboxing our tea gift box. who wants in?",
      chip: "1 unboxing · YouTube",
      reply: "",
    },
    {
      name: "Pahar Packs",
      place: "Sylhet",
      text: "need a weekend trip vlog with our backpack. who is going?",
      chip: "1 vlog · YouTube",
      reply: "",
    },
    {
      name: "Saat Rong Cafe",
      place: "Sylhet",
      text: "seven layer tea deserves a slow mo video. any takers?",
      chip: "1 reel · Instagram",
      reply: "",
    },
  ],
};

const DESKTOP_REPLIES = [
  "say less, i'm definitely getting this one",
  "count me in, no cap",
  "ok this one's mine, don't even try",
  "bet. drafting my pitch now",
  "the vibes are immaculate, i'm in",
  "wait this is actually my dream gig",
  "nobody move, i saw it first",
];

const PHONE_REPLIES = [
  "count me in, no cap",
  "say less, i'm in",
  "let me in on this",
  "bet, pitching rn",
  "ok this one is mine",
  "wait i need this",
  "been waiting for this",
];

const HANDLES = [
  "@tasnimeats",
  "@rafsan.films",
  "@nusrat.fits",
  "@ayaan.vlogs",
  "@mehjabin.m",
  "@zarif.shoots",
  "@ridi.daily",
  "@samin.makes",
];

function build(phone: boolean, random: () => number): Chats {
  const one = (gigs: Gig[]) => gigs[Math.floor(random() * gigs.length)];
  const shuffle = (list: string[]) => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const dhaka = one(GIGS.dhaka);
  const chattogram = one(GIGS.chattogram);
  const rajshahi = one(GIGS.rajshahi);
  const sylhet = one(GIGS.sylhet);
  const handles = shuffle(HANDLES);
  const general = shuffle(phone ? PHONE_REPLIES : DESKTOP_REPLIES);

  const brand = (gig: Gig): ChatWords => ({
    initial: gig.name[0],
    name: gig.name,
    meta: gig.place,
    text: gig.text,
    chip: gig.chip,
  });
  const reply = (index: number, gig: Gig, text: string): ChatWords => ({
    initial: handles[index][1].toUpperCase(),
    name: handles[index],
    meta: `re: ${gig.name}`,
    text,
  });

  const brands = {
    dhaka: brand(dhaka),
    chattogram: brand(chattogram),
    rajshahi: brand(rajshahi),
    sylhet: brand(sylhet),
  };
  // On phones every reply answers the Dhaka brand, in short general words.
  return phone
    ? {
        ...brands,
        replyA: reply(0, dhaka, general[0]),
        replyB: reply(1, dhaka, general[1]),
        replyC: reply(2, dhaka, general[2]),
        replyD: reply(3, dhaka, general[3]),
        replyE: reply(4, dhaka, general[4]),
      }
    : {
        ...brands,
        replyA: reply(0, dhaka, dhaka.reply),
        replyB: reply(1, dhaka, general[0]),
        replyC: reply(2, chattogram, chattogram.reply),
        replyD: reply(3, rajshahi, rajshahi.reply),
        replyE: reply(4, chattogram, general[1]),
      };
}

type ChatSet = { desktop: Chats; phone: Chats };

function chatSet(random: () => number): ChatSet {
  return { desktop: build(false, random), phone: build(true, random) };
}

// The server and the first client render must match, so they share this set.
const FIXED = chatSet(() => 0);

let picked: ChatSet | undefined;

export function fixedChats() {
  return FIXED;
}

/** Random chats, chosen once per page load. */
export function randomChats() {
  picked ??= chatSet(Math.random);
  return picked;
}
