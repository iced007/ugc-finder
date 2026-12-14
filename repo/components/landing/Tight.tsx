/**
 * Jakarta's punctuation carries wide side bearings at display sizes, which
 * leaves a visible gap before it. Wrap the mark to pull it back onto its word.
 */
export function Tight({ children }: { children: string }) {
  return <span className="-ml-[0.07em]">{children}</span>;
}
