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
  "header",
  "skip",
] as const;
const styles = Object.fromEntries(
  CLASS_NAMES.map((name) => [name, `intro-${name}`]),
) as Record<(typeof CLASS_NAMES)[number], string>;

// The landing intro, drawn on two fixed stages (desktop 1440×900, phone
// 390×844) that scale to fit the screen. It plays once per browser session:
// the logo's record dot blinks, the camera pushes into it, the dot opens into
// a map of Bangladesh, brands post gigs, creators reply, then everything
// settles into the hero with a scroll cue. Design: the "JORA landing intro"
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
  initial: string;
  name: string;
  meta: string;
  text: string;
  chip?: string;
  /** Position on the stage, in px. */
  box: { left: number; top?: number; bottom?: number; width?: number };
  /** Which edge the tail is on, and how far along that edge (px). */
  tail: [Side, number];
  /** Seconds after load when it pops in, and (optionally) leaves. */
  enter: number;
  leave?: number;
};

type Pin = { left: number; top: number; creator?: boolean; enter: number };
type Typing = { left: number; top: number; enter: number; leave?: number };

type StageSpec = {
  width: number;
  height: number;
  phone: boolean;
  map: { left: number; top: number; width: number; height: number };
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
  pins: Pin[];
  bubbles: Bubble[];
  typing: Typing[];
};

const FUCHKA = {
  kind: "brand",
  initial: "F",
  name: "Fuchka Lab",
  meta: "Mirpur, Dhaka",
  text: "new fuchka flavour just dropped. need a 30 sec reel, who's up for it?",
  chip: "1 reel · Instagram",
} as const;

const DESKTOP: StageSpec = {
  width: 1440,
  height: 900,
  phone: false,
  map: { left: 440, top: 60, width: 560, height: 780 },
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
  pins: [
    { left: 50.6, top: 48.2, enter: 6 },
    { left: 81.3, top: 72.9, enter: 6.6 },
    { left: 12.5, top: 38.9, enter: 7.2 },
    { left: 25.7, top: 59.2, creator: true, enter: 9 },
    { left: 83.3, top: 30, creator: true, enter: 9.45 },
    { left: 68.4, top: 54.3, creator: true, enter: 9.9 },
    { left: 26.6, top: 15.3, creator: true, enter: 10.35 },
    { left: 86.3, top: 88.5, creator: true, enter: 10.8 },
    { left: 50.4, top: 67.2, creator: true, enter: 13.4 },
  ],
  bubbles: [
    {
      ...FUCHKA,
      box: { left: 523, bottom: 482 },
      tail: ["bottom", 192],
      enter: 6.4,
    },
    {
      kind: "brand",
      initial: "N",
      name: "Nodi Threads",
      meta: "Chattogram",
      text: "eid drop incoming. need 3 creators to style our new kurtis. anyone?",
      chip: "3 posts · TikTok",
      box: { left: 913, top: 551 },
      tail: ["left", 70],
      enter: 7,
    },
    {
      kind: "brand",
      initial: "G",
      name: "Glow Gully",
      meta: "Rajshahi",
      text: "honest grwm videos for our new sunscreen. no fake hype, just vibes",
      chip: "2 videos · TikTok",
      box: { left: 192, top: 315 },
      tail: ["right", 40],
      enter: 7.6,
      leave: 12,
    },
    {
      kind: "creator",
      initial: "T",
      name: "@tasnimeats",
      meta: "re: Fuchka Lab",
      text: "let me in on this, fuchka is literally my whole personality",
      box: { left: 318, top: 484 },
      tail: ["right", 30],
      enter: 9,
      leave: 12,
    },
    {
      kind: "creator",
      initial: "R",
      name: "@rafsan.films",
      meta: "re: Fuchka Lab",
      text: "say less, i'm definitely getting this one",
      box: { left: 924, top: 256 },
      tail: ["left", 30],
      enter: 9.45,
    },
    {
      kind: "creator",
      initial: "N",
      name: "@nusrat.fits",
      meta: "re: Nodi Threads",
      text: "this is so me. sending my portfolio rn",
      box: { left: 841, top: 435 },
      tail: ["left", 40],
      enter: 9.9,
    },
    {
      kind: "creator",
      initial: "A",
      name: "@ayaan.vlogs",
      meta: "re: Glow Gully",
      text: "lowkey perfect for my page fr",
      box: { left: 323, top: 141 },
      tail: ["right", 30],
      enter: 10.35,
      leave: 12,
    },
    {
      kind: "creator",
      initial: "M",
      name: "@mehjabin.makes",
      meta: "re: Nodi Threads",
      text: "count me in, no cap",
      box: { left: 941, top: 712 },
      tail: ["left", 30],
      enter: 10.8,
    },
  ],
  typing: [
    { left: 506, top: 505, enter: 8.2, leave: 9 },
    { left: 924, top: 277, enter: 8.65, leave: 9.45 },
    { left: 841, top: 466, enter: 9.1, leave: 9.9 },
    { left: 511, top: 162, enter: 9.55, leave: 10.35 },
    { left: 941, top: 733, enter: 10, leave: 10.8 },
    { left: 740, top: 567, enter: 13.4 },
  ],
};

const PHONE: StageSpec = {
  width: 390,
  height: 844,
  phone: true,
  map: { left: 45, top: 213, width: 300, height: 418 },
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
  pins: [
    { left: 50.6, top: 48.2, enter: 6 },
    { left: 83.3, top: 30, enter: 6.6 },
    { left: 26.6, top: 15.3, creator: true, enter: 9 },
    { left: 12.5, top: 38.9, creator: true, enter: 9.45 },
    { left: 73.1, top: 26.9, creator: true, enter: 9.9 },
    { left: 86.3, top: 88.5, creator: true, enter: 10.35 },
  ],
  bubbles: [
    { ...FUCHKA, box: { left: 67, top: 432 }, tail: ["top", 123], enter: 6.4 },
    {
      kind: "brand",
      initial: "T",
      name: "Two Leaves Tea",
      meta: "Sylhet",
      text: "got a gig: unboxing our tea gift box. who wants in?",
      chip: "1 unboxing · YouTube",
      box: { left: 114, bottom: 524 },
      tail: ["bottom", 174],
      enter: 7,
      leave: 8.9,
    },
    {
      kind: "creator",
      initial: "A",
      name: "@ayaan.vlogs",
      meta: "re: Fuchka Lab",
      text: "count me in, no cap",
      box: { left: 16, bottom: 585 },
      tail: ["bottom", 102],
      enter: 9,
    },
    {
      kind: "creator",
      initial: "N",
      name: "@nusrat.fits",
      meta: "re: Fuchka Lab",
      text: "say less, i'm in",
      box: { left: 16, bottom: 487 },
      tail: ["bottom", 59],
      enter: 9.45,
      leave: 12,
    },
    {
      kind: "creator",
      initial: "R",
      name: "@rafsan.films",
      meta: "re: Fuchka Lab",
      text: "i'm definitely getting this one",
      box: { left: 204, bottom: 537, width: 170 },
      tail: ["bottom", 53],
      enter: 9.9,
    },
    {
      kind: "creator",
      initial: "T",
      name: "@tasnimeats",
      meta: "re: Fuchka Lab",
      text: "let me in on this",
      box: { left: 184, top: 601, width: 190 },
      tail: ["top", 113],
      enter: 10.35,
    },
  ],
  typing: [
    { left: 97, top: 227, enter: 8.2, leave: 9 },
    { left: 40, top: 325, enter: 8.65, leave: 9.45 },
    { left: 236, top: 275, enter: 9.1, leave: 9.9 },
    { left: 276, top: 601, enter: 9.55, leave: 10.35 },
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

function SpeechBubble({ bubble, phone }: { bubble: Bubble; phone: boolean }) {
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
        <span className={styles.avatar}>{bubble.initial}</span>
        <div className={styles.who}>
          <span className={styles.name}>{bubble.name}</span>
          <span className={styles.meta}>{bubble.meta}</span>
        </div>
        {showTag ? (
          <span className={styles.tag}>
            {bubble.kind === "brand" ? "Brand" : "Creator"}
          </span>
        ) : null}
      </div>
      <p className={styles.text}>{bubble.text}</p>
      {bubble.chip ? <span className={styles.chip}>{bubble.chip}</span> : null}
    </div>
  );
}

function ScrollCue({ style, delay }: { style: CSSProperties; delay: number }) {
  return (
    <a
      className={cx(
        styles.rise,
        styles.seq,
        "text-ink-soft hover:text-ink absolute flex w-60 flex-col items-center gap-2 text-sm font-medium no-underline",
      )}
      href="#how-it-works"
      style={{ ...style, ...vars({ "--in": `${delay}s` }) }}
    >
      Scroll to see how JORA works
      <span
        className={cx(
          styles.cueArrow,
          "border-line bg-card text-ink flex size-11 items-center justify-center rounded-full border",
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

function Stage({
  spec,
  scale,
  className,
}: {
  spec: StageSpec;
  scale: number;
  className: string;
}) {
  const { map, dot, logo, phone } = spec;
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
        style={vars({ "--group-end": spec.groupEnd })}
      >
        <div className={cx(styles.mapbox, styles.seq)} style={map}>
          <Image
            alt=""
            className={cx(styles.map, styles.seq)}
            height={map.height}
            priority
            src="/map/bangladesh.svg"
            style={vars({
              "--clip-from": `${dot.r}px`,
              "--clip-to": `${spec.clipTo}px`,
            })}
            unoptimized
            width={map.width}
          />
          {spec.pins.map((pin) => (
            <span
              className={cx(
                styles.pin,
                styles.seq,
                pin.creator && styles.pinCreator,
              )}
              key={`${pin.left}-${pin.top}`}
              style={{
                left: `${pin.left}%`,
                top: `${pin.top}%`,
                ...vars({ "--in": `${pin.enter}s` }),
              }}
            >
              <span className={styles.ring} />
            </span>
          ))}
        </div>

        {spec.typing.map((typing) => (
          <span
            className={cx(
              styles.typing,
              styles.seq,
              typing.leave !== undefined && styles.leaves,
            )}
            key={`${typing.left}-${typing.top}`}
            style={{
              left: typing.left,
              top: typing.top,
              ...vars({
                "--in": `${typing.enter}s`,
                "--out": `${typing.leave ?? 0}s`,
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
            key={bubble.name + bubble.box.left}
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
          dotClassName={cx(styles.dot, styles.seq)}
        />
      </div>

      {phone ? (
        <>
          <h1
            className={cx(
              styles.rise,
              styles.seq,
              "font-display absolute top-[84px] left-4 w-[358px] text-center text-[30px] leading-[1.15] font-extrabold",
            )}
            style={vars({ "--in": "13s" })}
          >
            Better connections.
            <br />
            Better content.
          </h1>
          <ScrollCue delay={13.4} style={{ left: 75, top: 716 }} />
        </>
      ) : (
        <>
          <div className="absolute top-[300px] left-[144px] flex w-[532px] flex-col">
            <p
              className={cx(
                styles.rise,
                styles.seq,
                "text-accent-ink text-sm font-medium",
              )}
              style={vars({ "--in": "13s" })}
            >
              Where brands meet creators.
            </p>
            <h1
              className={cx(
                styles.rise,
                styles.seq,
                "font-display mt-4 text-5xl leading-[1.1] font-extrabold",
              )}
              style={vars({ "--in": "13.15s" })}
            >
              Better connections.
              <br />
              Better content.
            </h1>
            <p
              className={cx(
                styles.rise,
                styles.seq,
                "text-ink-soft mt-5 max-w-[440px] text-lg",
              )}
              style={vars({ "--in": "13.3s" })}
            >
              Discover creators, collaborate on content and grow your brand.
              JORA makes every collaboration simpler.
            </p>
          </div>
          <ScrollCue delay={13.6} style={{ left: 600, top: 796 }} />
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

  const fit = (spec: StageSpec) =>
    Math.min(size.width / spec.width, size.height / spec.height, 1.25);

  return (
    <section
      aria-label="Introduction"
      className={cx(styles.root, (skipped || seenBefore) && styles.skipped)}
      ref={ref}
    >
      <div className={cx(styles.header, styles.seq)}>{header}</div>

      <Stage className="hidden md:block" scale={fit(DESKTOP)} spec={DESKTOP} />
      <Stage className="md:hidden" scale={fit(PHONE)} spec={PHONE} />

      <button
        className={cx(
          styles.skip,
          styles.seq,
          "bg-canvas text-ink-soft hover:text-ink absolute bottom-5 left-1/2 z-10 inline-flex min-h-11 -translate-x-1/2 items-center gap-1.5 rounded-(--radius-control) px-3.5 text-sm font-medium transition-colors md:right-10 md:left-auto md:translate-x-0",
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
