"use client";

import { useState } from "react";
import { useLang } from "@/lib/i18n.tsx";

export function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  const { t } = useLang();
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
      {done ? t("Copied", "已复制") : t("Copy", "复制")}
    </button>
  );
}
