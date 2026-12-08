"use client";

import { useState } from "react";
import { writeClipboard } from "@/components/agent/clipboard.ts";
import { useLang } from "@/lib/i18n.tsx";
import s from "./snippet.module.css";

/** A code block with a copy button. */
export function Snippet({ code, label }: { code: string; label?: string }) {
  const { t } = useLang();
  const [done, setDone] = useState(false);
  return (
    <div className={s.box}>
      <div className={s.bar}>
        <span>{label ?? "TypeScript · viem"}</span>
        <button
          onClick={async () => {
            if (await writeClipboard(code)) {
              setDone(true);
              setTimeout(() => setDone(false), 1400);
            }
          }}
        >
          {done ? t("Copied", "已复制") : t("Copy", "复制")}
        </button>
      </div>
      <pre className={s.code}>{code}</pre>
    </div>
  );
}
