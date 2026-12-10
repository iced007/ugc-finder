// The JORA logo, drawn from the same paths as public/logo/*.svg.
// Logo colours are fixed artwork (docs/v2/brand.md, "Logo"), so they are set
// here rather than read from theme tokens; `mono` follows the text colour.

type LogoProps = {
  variant?: "wordmark" | "icon";
  tone?: "light" | "dark" | "mono";
  /** Set the height here. The wordmark needs h-8 or more to stay 72px wide. */
  className?: string;
  /** True when visible text next to the logo already says JORA. */
  decorative?: boolean;
  /** Class on the record dot, for the landing intro's blink. */
  dotClassName?: string;
};

const INK = "#252925";
const CREAM = "#F5F1E9";
const CANVAS = "#FAF8F5";
const LIVE = "#C2185B";
const NIGHT = "#1B1A33";

// Letters: J and r from Urbanist 900 (slanted J top, tapered hook, rounded r
// shoulder) and a from Bricolage Grotesque 800 (no foot, opened bowl), both
// under the SIL Open Font License. The o is a 9:16 phone screen with a
// pink record dot, with the same space on each side. Units: x-height
// 1000, baseline at y = 0.
const WORD_VIEWBOX = "-40 -1470 3504 1520";
const J = "M342 26Q260 26 181.5 -2Q90 -50 20 -170L232 -314Q249 -301 276 -287.5Q303 -274 342 -274Q389 -274 428 -297.5Q467 -321 490.5 -360Q514 -399 514 -446V-1330L814 -1440V-446Q814 -316 750 -209Q686 -102 579 -38Q472 26 342 26Z";
const R = "M121 0 120 -640Q120 -1028 670 -1028Q724 -1028 780 -1012L662 -708Q627 -724 590 -724Q543 -724 504.5 -701.5Q466 -679 443.5 -640.5Q421 -602 421 -555V0Z";
const A = "M331.4 26.5Q255.7 26.5 187.5 0Q119.3 -26.5 75.8 -86.2Q32.2 -145.8 32.2 -246.2Q32.2 -339 68.2 -396.8Q104.2 -454.5 164.8 -489.6Q225.4 -524.6 297.3 -542.6Q369.3 -560.6 439.4 -573.9Q537.9 -592.8 587.1 -604.2Q636.4 -615.5 654.4 -630.7Q672.3 -645.8 672.3 -672.3Q672.3 -727.3 631.6 -755.7Q590.9 -784.1 524.6 -784.1Q483 -784.1 441.3 -768.9Q399.6 -753.8 373.1 -715Q346.6 -676.1 348.5 -604.2L75.8 -623.1Q72 -742.4 111.7 -821Q151.5 -899.6 220.6 -944.1Q289.8 -988.6 372.2 -1007.6Q454.5 -1026.5 536 -1026.5Q685.6 -1026.5 782.2 -970.6Q878.8 -914.8 925.2 -809.7Q971.6 -704.5 971.6 -554.9V-376.9Q971.6 -150 820 -50Q700 26.5 512.3 18Q433.7 26.5 331.4 26.5ZM 422.1 -151.5Q 459.1 -151.5 501.6 -165.7Q 544.1 -179.8 582.2 -212.5Q 620.3 -245.2 644.2 -302.9Q 668.2 -360.6 668.2 -445.5V -497.8L 727 -504.4Q 709.6 -476 669.3 -458.6Q 629 -441.2 578.9 -431.4Q 528.8 -421.6 477.6 -411.8Q 426.4 -402 382.9 -385.7Q 339.3 -369.3 312.1 -342.1Q 284.9 -314.9 284.9 -267Q 284.9 -210.3 325.2 -180.9Q 365.5 -151.5 422.1 -151.5Z";
const R_X = 1634;
const A_X = 2452;
const PHONE = "M1134 -945H1434Q1564 -945 1564 -815V-185Q1564 -55 1434 -55H1134Q1004 -55 1004 -185V-815Q1004 -945 1134 -945Z";
const SPEAKER = "M1224 -810H1344";
const STROKE = 120;
const DOT = { cx: 1284, cy: -460, r: 160 };
// Centres the phone on the 1000-unit icon square.
const ICON_TRANSFORM = "translate(500 500) scale(0.6) translate(-1284 500)";

function Phone({ frame, dot, dotClassName }: { frame: string; dot: string; dotClassName?: string }) {
  return (
    <>
      <g fill="none" stroke={frame} strokeLinecap="round" strokeLinejoin="round">
        <path d={PHONE} strokeWidth={STROKE} />
        <path d={SPEAKER} strokeWidth={56} />
      </g>
      <circle className={dotClassName} cx={DOT.cx} cy={DOT.cy} r={DOT.r} fill={dot} />
    </>
  );
}

export function Logo({ variant = "wordmark", tone = "light", className, decorative = false, dotClassName }: LogoProps) {
  const a11y = decorative ? { "aria-hidden": true } : { role: "img", "aria-label": "JORA" };

  if (variant === "icon") {
    if (tone === "mono") {
      return (
        <svg viewBox="0 0 1000 1000" className={className} {...a11y}>
          <g transform={ICON_TRANSFORM}>
            <Phone frame="currentColor" dot="currentColor" />
          </g>
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 1000 1000" className={className} {...a11y}>
        <rect width="1000" height="1000" rx="220" fill={NIGHT} />
        <g transform={ICON_TRANSFORM}>
          <Phone frame={CANVAS} dot={LIVE} />
        </g>
      </svg>
    );
  }

  const letters = tone === "dark" ? CREAM : tone === "mono" ? "currentColor" : INK;

  return (
    <svg viewBox={WORD_VIEWBOX} className={className} {...a11y}>
      <g fill={letters}>
        <path d={J} />
        <path transform={`translate(${R_X} 0)`} d={R} />
        <path transform={`translate(${A_X} 0)`} d={A} />
      </g>
      <Phone frame={letters} dot={tone === "mono" ? letters : LIVE} dotClassName={dotClassName} />
    </svg>
  );
}
