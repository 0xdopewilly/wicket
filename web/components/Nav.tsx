"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SITE } from "@/lib/site.ts";
import s from "./Nav.module.css";

type Theme = "light" | "dark";

function currentTheme(): Theme {
  const set = document.documentElement.dataset.theme;
  if (set === "light" || set === "dark") return set;
  return matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function Nav() {
  const [theme, setTheme] = useState<Theme>("dark");
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const last = useRef(0);

  useEffect(() => {
    setTheme(currentTheme());
    const onScroll = () => {
      const y = window.scrollY;
      setHidden(y > 240 && y > last.current + 4);
      if (y < last.current - 4 || y < 240) setHidden(false);
      last.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function toggle(e: React.MouseEvent<HTMLButtonElement>) {
    const next: Theme = currentTheme() === "dark" ? "light" : "dark";
    const apply = () => {
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem("wicket-theme", next);
      } catch {}
      setTheme(next);
      window.dispatchEvent(new CustomEvent("wicket-theme", { detail: next }));
    };
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
    if (!doc.startViewTransition || reduce) return apply();
    const { clientX: x, clientY: y } = e;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    doc.startViewTransition(apply).ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 650, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    });
  }

  return (
    <header className={s.bar} data-hidden={hidden || undefined}>
      <nav className={s.pill} aria-label="Main">
        <Link href="/" className={s.brand} aria-label="Wicket home">
          <span className={s.mark} aria-hidden />
          Wicket
        </Link>
        <div className={s.links}>
          <Link href="/#how">How it works</Link>
          <Link href="/start">Start</Link>
          <Link href="/lists" data-keep="">
            Lists
          </Link>
          <Link href="/#builders">Builders</Link>
          <Link href="/docs" data-keep="">
            Docs
          </Link>
          <a href={SITE.github} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </div>
        <button className={s.theme} onClick={toggle} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
          <span className={s.sun} data-on={theme === "light" || undefined} />
        </button>
        <div className={s.add}>
          <button className={s.addBtn} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            Add Wicket
          </button>
          <div className={s.menu} data-open={open || undefined} onClick={() => setOpen(false)}>
            <a href={SITE.telegramAdd} target="_blank" rel="noreferrer">
              <b>Telegram</b> <span>Add to a group</span>
            </a>
            <a href={SITE.discordAdd} target="_blank" rel="noreferrer">
              <b>Discord</b> <span>Add to a server</span>
            </a>
            <Link href="/lists">
              <b>A list</b> <span>For X, WhatsApp, anywhere</span>
            </Link>
          </div>
        </div>
      </nav>
    </header>
  );
}
