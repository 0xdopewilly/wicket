"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SITE } from "@/lib/site.ts";
import { useLang } from "@/lib/i18n.tsx";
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
  const { t, zh, setLang } = useLang();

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
        <Link href="/" className={s.brand} aria-label={t("Wicket home", "Wicket 首页")}>
          <span className={s.mark} aria-hidden />
          Wicket
        </Link>
        <div className={s.links}>
          <Link href="/#how">{t("How it works", "工作原理")}</Link>
          <Link href="/start">{t("Start", "上手")}</Link>
          <Link href="/lists" data-keep="" data-roomier="">
            {t("Lists", "名单")}
          </Link>
          <Link href="/keys" data-keep="" data-roomy="">
            {t("Keys", "密钥")}
          </Link>
          <Link href="/#builders">{t("Builders", "开发者")}</Link>
          <Link href="/me" data-keep="">
            {t("My Wicket", "我的 Wicket")}
          </Link>
          <Link href="/docs" data-keep="" data-docs="">
            {t("Docs", "文档")}
          </Link>
          <a href={SITE.github} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </div>
        <button
          className={s.lang}
          onClick={() => setLang(zh ? "en" : "zh")}
          lang={zh ? "en" : "zh-CN"}
          aria-label={zh ? "Switch to English" : "切换到中文"}
        >
          {zh ? "EN" : "中文"}
        </button>
        <button
          className={s.theme}
          onClick={toggle}
          aria-label={theme === "dark" ? t("Switch to light theme", "切换到浅色主题") : t("Switch to dark theme", "切换到深色主题")}
        >
          <span className={s.sun} data-on={theme === "light" || undefined} />
        </button>
        <div className={s.add}>
          <button className={s.addBtn} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            {t("Add", "添加")}
            <span className={s.addTail}> Wicket</span>
          </button>
          <div className={s.menu} data-open={open || undefined} onClick={() => setOpen(false)}>
            <a href={SITE.telegramAdd} target="_blank" rel="noreferrer">
              <b>Telegram</b> <span>{t("Add to a group", "添加到群组")}</span>
            </a>
            <a href={SITE.discordAdd} target="_blank" rel="noreferrer">
              <b>Discord</b> <span>{t("Add to a server", "添加到服务器")}</span>
            </a>
            <Link href="/lists">
              <b>{t("A list", "一份名单")}</b> <span>{t("For X, WhatsApp, anywhere", "用于 X、WhatsApp 或任何地方")}</span>
            </Link>
            <Link href="/keys">
              <b>{t("An API", "一个 API")}</b> <span>{t("One key per human", "每人一把密钥")}</span>
            </Link>
          </div>
        </div>
      </nav>
    </header>
  );
}
