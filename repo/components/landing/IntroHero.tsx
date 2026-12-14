"use client";

import Image from "next/image";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  type Chats,
  type ChatSlot,
  type ChatWords,
  fixedChats,
  randomChats,
} from "@/components/landing/introChats";
import { Tight } from "@/components/landing/Tight";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import "./IntroHero.css";

// Class names in IntroHero.css. A plain stylesheet with an `intro-` prefix:
// this project's Turbopack rule loads every .css file as global CSS, so CSS
// modules would not be scoped.
const CLASS_NAMES = [
  "root",
  "skipped",
  "seq",
  "stage",
  "group",
  "arch",
  "mapbox",
  "map",
  "disc",
  "logo",
  "dot",
  "pin",
  "pinCreator",
  "ring",
  "bubble",
  "leaves",
  "brand",
  "creator",
  "phone",
  "tail",
  "head",
  "avatar",
  "who",
  "name",
  "meta",
  "tag",
  "text",
  "chip",
  "typing",
  "rise",
  "cueArrow",
  "matchBrand",
  "matchCreator",
  "one",
  "halo",
  "thread",
  "match",
  "matchBn",
  "matchEn",
  "header",
  "skip",
] as const;
const styles = Object.fromEntries(
  CLASS_NAMES.map((name) => [name, `intro-${name}`]),
) as Record<(typeof CLASS_NAMES)[number], string>;

// The landing intro, drawn on two fixed stages (desktop 1440×900, phone
// 390×844) that scale to fit the screen. It plays once per browser session:
// the logo's record dot blinks, the camera pushes into it, the dot opens into
// a map of Bangladesh, brands post gigs, creators reply, one brand and one
// creator are matched, then it settles into the hero with a scroll cue. Design: the "JORA landing intro"
// canvas, boards 01–06B. Brands and handles are made up.

const SEEN_KEY = "jora-intro-seen";

// Plays once per browser session: whether it had already played is read once,
// when the page first renders in the browser, and kept for the page's life.
let seenAtLoad: boolean | undefined;

function readSeenAtLoad() {
  if (seenAtLoad === undefined) {
    try {
      seenAtLoad = sessionStorage.getItem(SEEN_KEY) !== null;
    } catch {
      seenAtLoad = false;
    }
  }
  return seenAtLoad;
}

function noSubscribe() {
  return () => {};
}

type Side = "top" | "bottom" | "left" | "right";

type Bubble = {
  kind: "brand" | "creator";
  /** Which words it shows, from introChats.ts. */
  slot: ChatSlot;
  /** Position on the stage, in px. */
  box: { left: number; top?: number; bottom?: number; width?: number };
  /** Which edge the tail is on, and how far along that edge (px). */
  tail: [Side, number];
  /** Seconds after load when it pops in, and (optionally) leaves. */
  enter: number;
  leave?: number;
};

type Pin = { left: number; top: number; creator?: boolean; enter: number };

/** The pair that stays: the `dhaka` brand bubble and the `replyB` reply. */
type Match = {
  brand: Pin;
  creator: Pin;
  /** How far the creator's pin glides to reach the brand's, in map px. */
  glide: { x: number; y: number };
  /** SVG paths on the stage, from each of the two bubbles to the label. */
  threads: [string, string];
  label: { left: number; top: number };
};

// Everything except the matched pair leaves together.
const LEAVE = 9.6;
type Typing = { left: number; top: number; enter: number; leave: number };

type StageSpec = {
  width: number;
  height: number;
  phone: boolean;
  map: { left: number; top: number; width: number; height: number };
  /** The map is drawn this much smaller than its box, so it clears the arch. */
  mapScale: number;
  /** The arch's top and bottom edges on the stage, in px. */
  arch: { top: number; bottom: number };
  /** The record dot once the camera has pushed in: centre and radius. */
  dot: { x: number; y: number; r: number };
  clipTo: number;
  /** The wordmark drawn at its pushed-in size, and how it starts and leaves. */
  logo: {
    left: number;
    top: number;
    width: number;
    height: number;
    origin: string;
    from: string;
    out: number;
  };
  groupEnd: string;
  match: Match;
  /** The other pins; they all leave. */
  pins: Pin[];
  bubbles: Bubble[];
  typing: Typing[];
};

const DESKTOP: StageSpec = {
  width: 1440,
  height: 900,
  phone: false,
  map: { left: 440, top: 60, width: 560, height: 780 },
  mapScale: 0.86,
  arch: { top: 24, bottom: 821 },
  dot: { x: 720, y: 450, r: 157 },
  clipTo: 520,
  logo: {
    left: -570.8,
    top: -534.5,
    width: 3416,
    height: 1481.7,
    origin: "1290.8px 984.5px",
    from: "translate(-68.4px, 40px) scale(0.16393)",
    out: 2.623,
  },
  groupEnd: "translate(321.6px, 48.4px) scale(0.86)",
  match: {
    brand: { left: 50.6, top: 48.2, enter: 5 },
    creator: { left: 83.3, top: 30, creator: true, enter: 7.6 },
    glide: { x: -183.1, y: 142 },
    threads: [
      "M540 420 C 520 476, 596 494, 646 479",
      "M968 338 C 1000 430, 880 494, 800 479",
    ],
    label: { left: 723, top: 462 },
  },
  pins: [
    { left: 81.3, top: 72.9, enter: 5.6 },
    { left: 12.5, top: 38.9, enter: 6.2 },
    { left: 25.7, top: 59.2, creator: true, enter: 8 },
    { left: 68.4, top: 54.3, creator: true, enter: 8.4 },
    { left: 26.6, top: 15.3, creator: true, enter: 8.8 },
    { left: 86.3, top: 88.5, creator: true, enter: 9.2 },
  ],
  bubbles: [
    {
      kind: "brand",
      slot: "dhaka",
      box: { left: 523, bottom: 482 },
      tail: ["bottom", 192],
      enter: 5.4,
    },
    {
      kind: "brand",
      slot: "chattogram",
      box: { left: 913, top: 551 },
      tail: ["left", 70],
      enter: 6,
      leave: LEAVE,
    },
    {
      kind: "brand",
      slot: "rajshahi",
      box: { left: 192, top: 315 },
      tail: ["right", 40],
      enter: 6.6,
      leave: LEAVE,
    },
    {
      kind: "creator",
      slot: "replyA",
      box: { left: 318, top: 484 },
      tail: ["right", 30],
      enter: 8,
      leave: LEAVE,
    },
    {
      kind: "creator",
      slot: "replyB",
      box: { left: 924, top: 256 },
      tail: ["left", 30],
      enter: 7.6,
    },
    {
      kind: "creator",
      slot: "replyC",
      box: { left: 841, top: 435 },
      tail: ["left", 40],
      enter: 8.4,
      leave: LEAVE,
    },
    {
      kind: "creator",
      slot: "replyD",
      box: { left: 323, top: 141 },
      tail: ["right", 30],
      enter: 8.8,
      leave: LEAVE,
    },
    {
      kind: "creator",
      slot: "replyE",
      box: { left: 941, top: 712 },
      tail: ["left", 30],
      enter: 9.2,
      leave: LEAVE,
    },
  ],
  typing: [
    { left: 924, top: 277, enter: 6.9, leave: 7.6 },
    { left: 506, top: 505, enter: 7.3, leave: 8 },
    { left: 841, top: 466, enter: 7.7, leave: 8.4 },
    { left: 511, top: 162, enter: 8.1, leave: 8.8 },
    { left: 941, top: 733, enter: 8.5, leave: 9.2 },
  ],
};

const PHONE: StageSpec = {
  width: 390,
  height: 844,
  phone: true,
  map: { left: 45, top: 213, width: 300, height: 418 },
  mapScale: 0.8,
  arch: { top: 222, bottom: 609 },
  dot: { x: 195, y: 422, r: 120.5 },
  clipTo: 280,
  logo: {
    left: -802.2,
    top: -338.8,
    width: 2640,
    height: 1144.8,
    origin: "997.2px 760.8px",
    from: "translate(-26.9px, 15.7px) scale(0.08333)",
    out: 2.5,
  },
  groupEnd: "none",
  match: {
    brand: { left: 50.6, top: 48.2, enter: 5 },
    creator: { left: 73.1, top: 26.9, creator: true, enter: 7.6 },
    glide: { x: -67.5, y: 89.1 },
    threads: [
      "M86 432 C 66 398, 94 386, 120 387",
      "M330 309 C 348 352, 302 388, 274 387",
    ],
    label: { left: 197, top: 370 },
  },
  pins: [
    { left: 83.3, top: 30, enter: 5.6 },
    { left: 26.6, top: 15.3, creator: true, enter: 8 },
    { left: 12.5, top: 38.9, creator: true, enter: 8.4 },
    { left: 86.3, top: 88.5, creator: true, enter: 8.8 },
  ],
  bubbles: [
    {
      kind: "brand",
      slot: "dhaka",
      box: { left: 67, top: 432 },
      tail: ["top", 123],
      enter: 5.4,
    },
    {
      kind: "brand",
      slot: "sylhet",
      box: { left: 114, bottom: 524 },
      tail: ["bottom", 174],
      enter: 6,
      leave: 7.4,
    },
    {
      kind: "creator",
      slot: "replyD",
      box: { left: 16, bottom: 585 },
      tail: ["bottom", 102],
      enter: 8,
      leave: LEAVE,
    },
    {
      kind: "creator",
      slot: "replyC",
      box: { left: 16, bottom: 487 },
      tail: ["bottom", 59],
      enter: 8.4,
      leave: LEAVE,
    },
    {
      kind: "creator",
      slot: "replyB",
      box: { left: 204, bottom: 537, width: 170 },
      tail: ["bottom", 53],
      enter: 7.6,
    },
    {
      kind: "creator",
      slot: "replyA",
      box: { left: 184, top: 601, width: 190 },
      tail: ["top", 113],
      enter: 8.8,
      leave: LEAVE,
    },
  ],
  typing: [
    { left: 236, top: 275, enter: 6.9, leave: 7.6 },
    { left: 97, top: 227, enter: 7.3, leave: 8 },
    { left: 40, top: 325, enter: 7.7, leave: 8.4 },
    { left: 276, top: 601, enter: 8.1, leave: 8.8 },
  ],
};

function cx(...names: (string | false | undefined)[]) {
  return names.filter(Boolean).join(" ");
}

function vars(values: Record<string, string | number>): CSSProperties {
  return values as CSSProperties;
}

function tailPlacement([side, at]: [Side, number], phone: boolean) {
  const inset = phone ? -5 : -6;
  const mid = at + (phone ? 7 : 8);
  const tail: CSSProperties =
    side === "top"
      ? { top: inset, left: at }
      : side === "bottom"
        ? { bottom: inset, left: at }
        : side === "left"
          ? { left: inset, top: at }
          : { right: inset, top: at };
  const origin =
    side === "top"
      ? `${mid}px -8px`
      : side === "bottom"
        ? `${mid}px calc(100% + 8px)`
        : side === "left"
          ? `-8px ${mid}px`
          : `calc(100% + 8px) ${mid}px`;
  return { tail, origin };
}

function SpeechBubble({
  bubble,
  words,
  phone,
}: {
  bubble: Bubble;
  words: ChatWords;
  phone: boolean;
}) {
  const { tail, origin } = tailPlacement(bubble.tail, phone);
  const leaves = bubble.leave !== undefined;
  // Creators' role tag is dropped on phones for room; the @handle carries it.
  const showTag = bubble.kind === "brand" || !phone;
  return (
    <div
      className={cx(
        styles.bubble,
        styles.seq,
        styles[bubble.kind],
        phone && styles.phone,
        leaves && styles.leaves,
      )}
      style={{
        ...bubble.box,
        transformOrigin: origin,
        ...vars({
          "--in": `${bubble.enter}s`,
          "--out": `${bubble.leave ?? 0}s`,
        }),
      }}
    >
      <span className={styles.tail} style={tail} />
      <div className={styles.head}>
        <span className={styles.avatar}>{words.initial}</span>
        <div className={styles.who}>
          <span className={styles.name}>{words.name}</span>
          <span className={styles.meta}>{words.meta}</span>
        </div>
        {showTag ? (
          <span className={styles.tag}>
            {bubble.kind === "brand" ? "Brand" : "Creator"}
          </span>
        ) : null}
      </div>
      <p className={styles.text}>{words.text}</p>
      {words.chip ? <span className={styles.chip}>{words.chip}</span> : null}
    </div>
  );
}

function ScrollCue({ style, delay }: { style: CSSProperties; delay: number }) {
  return (
    <a
      className={cx(
        styles.rise,
        styles.seq,
        "text-canvas hover:text-pink-light absolute flex w-60 flex-col items-center gap-2 text-sm font-medium no-underline",
      )}
      href="#how-it-works"
      style={{ ...style, ...vars({ "--in": `${delay}s` }) }}
    >
      Scroll to see how JORA works
      <span
        className={cx(
          styles.cueArrow,
          styles.seq,
          "border-canvas flex size-11 items-center justify-center rounded-full border",
        )}
      >
        <svg
          aria-hidden="true"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="M12 5v14M6 13l6 6 6-6" />
        </svg>
      </span>
    </a>
  );
}

// Grow as the stage shrinks, so they stay at least 48px tall on screen.
function HeroButtons({ phone }: { phone: boolean }) {
  const shared = cx(
    "min-h-[max(48px,calc(49px/var(--s,1)))]!",
    phone && "flex-1 px-3! text-[15px]! whitespace-nowrap",
  );
  return (
    <div className={cx("flex", phone ? "gap-2" : "gap-3")}>
      <Button
        arrow={!phone}
        className={shared}
        href="/waitlist?role=brand"
        size="lg"
        variant="marigold"
      >
        {phone ? "Brand waitlist" : "Get early access as a brand"}
      </Button>
      <Button
        className={shared}
        href="/waitlist?role=creator"
        size="lg"
        variant="night-outline"
      >
        {phone ? "Creator waitlist" : "Get early access as a creator"}
      </Button>
    </div>
  );
}

function Headline() {
  return (
    <>
      Your brand<Tight>,</Tight> live on a creator<Tight>’</Tight>s page
      <Tight>.</Tight>
    </>
  );
}

// The arch frames the map with room all round: rounded on top like a
// rickshaw's painted back panel, square-ish at the bottom.
function archBox({ map, arch }: StageSpec): CSSProperties {
  const pad = Math.round(map.width * 0.065);
  const width = map.width + pad * 2;
  return {
    left: map.left - pad,
    top: arch.top,
    width,
    height: arch.bottom - arch.top,
    borderRadius: `${width / 2}px ${width / 2}px 28px 28px`,
  };
}

function MapPin({ pin, className }: { pin: Pin; className: string }) {
  return (
    <span
      className={cx(
        styles.pin,
        styles.seq,
        pin.creator && styles.pinCreator,
        className,
      )}
      style={{
        left: `${pin.left}%`,
        top: `${pin.top}%`,
        ...vars({ "--in": `${pin.enter}s`, "--out": `${LEAVE}s` }),
      }}
    >
      <span className={styles.ring} />
    </span>
  );
}

function Stage({
  spec,
  chats,
  scale,
  className,
}: {
  spec: StageSpec;
  chats: Chats;
  scale: number;
  className: string;
}) {
  const { map, dot, logo, phone, match } = spec;
  const merged = {
    left: `${match.brand.left}%`,
    top: `${match.brand.top}%`,
  };
  return (
    <div
      className={cx(styles.stage, className)}
      style={{
        width: spec.width,
        height: spec.height,
        ...vars({ "--s": scale }),
      }}
    >
      <div
        aria-hidden="true"
        className={cx(styles.group, styles.seq)}
        style={vars({
          "--group-end": spec.groupEnd,
          "--glide-x": `${match.glide.x}px`,
          "--glide-y": `${match.glide.y}px`,
        })}
      >
        {/* The rickshaw back-panel arch that frames the map */}
        <div className={cx(styles.arch, styles.seq)} style={archBox(spec)} />
        <div
          className={cx(styles.mapbox, styles.seq)}
          style={{ ...map, transform: `scale(${spec.mapScale})` }}
        >
          <Image
            alt=""
            className={cx(styles.map, styles.seq)}
            height={map.height}
            priority
            // Bump the number when the file changes: browsers cache it for a week.
            src="/map/bangladesh.svg?v=2"
            style={vars({
              // In map px, which the scale shrinks: start the size of the disc.
              "--clip-from": `${dot.r / spec.mapScale}px`,
              "--clip-to": `${spec.clipTo / spec.mapScale}px`,
            })}
            unoptimized
            width={map.width}
          />
          {spec.pins.map((pin) => (
            <MapPin
              className={styles.leaves}
              key={`${pin.left}-${pin.top}`}
              pin={pin}
            />
          ))}
          <MapPin className={styles.matchBrand} pin={match.brand} />
          <MapPin className={styles.matchCreator} pin={match.creator} />
          {/* The two pins, merged into one */}
          <span className={cx(styles.halo, styles.seq)} style={merged} />
          <span className={cx(styles.one, styles.seq)} style={merged} />
        </div>

        {/* Before the bubbles, so a tall bubble covers a thread's start */}
        <svg
          className="pointer-events-none absolute inset-0 overflow-visible"
          height="100%"
          width="100%"
        >
          {match.threads.map((path) => (
            <path
              className={cx(styles.thread, styles.seq)}
              d={path}
              key={path}
              pathLength={1}
            />
          ))}
        </svg>
        <div className={cx(styles.match, styles.seq)} style={match.label}>
          <span className={styles.matchBn} lang="bn">
            জোড়া হলো
          </span>
          <span className={styles.matchEn}>Matched</span>
        </div>

        {spec.typing.map((typing) => (
          <span
            className={cx(styles.typing, styles.seq, styles.leaves)}
            key={`${typing.left}-${typing.top}`}
            style={{
              left: typing.left,
              top: typing.top,
              ...vars({
                "--in": `${typing.enter}s`,
                "--out": `${typing.leave}s`,
              }),
            }}
          >
            <span />
            <span />
            <span />
          </span>
        ))}

        {spec.bubbles.map((bubble) => (
          <SpeechBubble
            bubble={bubble}
            key={bubble.slot}
            words={chats[bubble.slot]}
            phone={phone}
          />
        ))}
      </div>

      {/* The record dot, grown, turning into the map */}
      <div
        aria-hidden="true"
        className={cx(styles.disc, styles.seq)}
        style={{
          left: dot.x - dot.r,
          top: dot.y - dot.r,
          width: dot.r * 2,
          height: dot.r * 2,
        }}
      />

      {/* The wordmark at its pushed-in size; it starts small and centred */}
      <div
        aria-hidden="true"
        className={cx(styles.logo, styles.seq)}
        style={{
          left: logo.left,
          top: logo.top,
          width: logo.width,
          height: logo.height,
          transformOrigin: logo.origin,
          ...vars({ "--logo-from": logo.from, "--logo-out": logo.out }),
        }}
      >
        <Logo
          className="block h-full w-full"
          decorative
          tone="dark"
          dotClassName={cx(styles.dot, styles.seq)}
        />
      </div>

      {phone ? (
        <>
          <h1
            className={cx(
              styles.rise,
              styles.seq,
              "font-display text-canvas absolute top-[84px] left-4 w-[358px] text-center text-[36px] leading-none font-extrabold tracking-[-0.03em]",
            )}
            style={vars({ "--in": "11.2s" })}
          >
            <Headline />
          </h1>
          <p
            className={cx(
              styles.rise,
              styles.seq,
              "text-canvas/80 absolute top-[164px] left-4 w-[358px] text-center text-base leading-snug",
            )}
            style={vars({ "--in": "11.3s" })}
          >
            Pay through JORA. The creator gets paid only when the post is live.
          </p>
          <div
            className={cx(
              styles.rise,
              styles.seq,
              "absolute top-[676px] left-4 w-[358px]",
            )}
            style={vars({ "--in": "11.4s" })}
          >
            <HeroButtons phone />
          </div>
          <ScrollCue delay={11.6} style={{ left: 75, top: 744 }} />
        </>
      ) : (
        <>
          <div className="absolute top-[290px] left-[176px] flex w-[490px] flex-col">
            <h1
              className={cx(
                styles.rise,
                styles.seq,
                "font-display text-canvas text-[56px] leading-none font-extrabold tracking-[-0.03em]",
              )}
              style={vars({ "--in": "11.4s" })}
            >
              <Headline />
            </h1>
            <p
              className={cx(
                styles.rise,
                styles.seq,
                "text-canvas mt-5 max-w-[440px] text-lg",
              )}
              style={vars({ "--in": "11.55s" })}
            >
              Hire a Bangladeshi creator to post about your brand on their own
              page. You pay through JORA, and the money is released only once
              the post is live.
            </p>
            <div
              className={cx(styles.rise, styles.seq, "mt-7")}
              style={vars({ "--in": "11.7s" })}
            >
              <HeroButtons phone={false} />
            </div>
          </div>
          <ScrollCue delay={11.85} style={{ left: 600, top: 806 }} />
        </>
      )}
    </div>
  );
}

export function IntroHero({ header }: { header: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [size, setSize] = useState({ width: 1440, height: 900 });
  const [skipped, setSkipped] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const chats = useSyncExternalStore(noSubscribe, randomChats, fixedChats);
  const seenBefore = useSyncExternalStore(
    noSubscribe,
    readSeenAtLoad,
    () => false,
  );

  useEffect(() => {
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      // Storage blocked: it plays every time.
    }
  }, []);

  const final = skipped || seenBefore;

  useEffect(() => {
    if (final) return;
    const skip = () => setSkipped(true);
    window.addEventListener("wheel", skip, { passive: true });
    window.addEventListener("touchmove", skip, { passive: true });
    return () => {
      window.removeEventListener("wheel", skip);
      window.removeEventListener("touchmove", skip);
    };
  }, [final]);

  const fit = (spec: StageSpec) =>
    Math.min(size.width / spec.width, size.height / spec.height, 1.25);

  return (
    <section
      aria-label="Introduction"
      className={cx(styles.root, final && styles.skipped)}
      ref={ref}
    >
      <div className={styles.header}>{header}</div>

      <Stage
        chats={chats.desktop}
        className="hidden md:block"
        scale={fit(DESKTOP)}
        spec={DESKTOP}
      />
      <Stage
        chats={chats.phone}
        className="md:hidden"
        scale={fit(PHONE)}
        spec={PHONE}
      />

      <button
        className={cx(
          styles.skip,
          styles.seq,
          "bg-canvas/12 text-canvas hover:bg-canvas/20 absolute bottom-5 left-1/2 z-10 inline-flex min-h-11 -translate-x-1/2 items-center gap-1.5 rounded-(--radius-control) px-3.5 text-sm font-medium transition-colors md:right-10 md:left-auto md:translate-x-0",
        )}
        onClick={() => setSkipped(true)}
        type="button"
      >
        Skip intro
        <svg
          aria-hidden="true"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="M9 6l6 6-6 6" />
        </svg>
      </button>
    </section>
  );
}
