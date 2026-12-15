"use client";

import { useState } from "react";

/**
 * A button label that rises into place when its text changes, for example
 * "Save profile" to "Saving…" (motion-02.md M.9). The first render never moves.
 */
export function SwapText({ text }: { text: string }) {
  const [shown, setShown] = useState(text);
  const [changes, setChanges] = useState(0);

  // Adjust state while rendering when the prop changes; no effect needed.
  if (text !== shown) {
    setShown(text);
    setChanges(changes + 1);
  }

  return (
    <span key={changes} className={changes ? "label-roll" : undefined}>
      {text}
    </span>
  );
}
