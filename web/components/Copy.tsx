"use client";

import { useState } from "react";

export function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        } catch {}
      }}
      style={{ color: done ? "var(--green)" : "var(--text)", fontSize: 14, fontWeight: 600 }}
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}
