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
  const [more, setMore] = useState(false);
  const last = useRef(0);
  const bar = useRef<HTMLElement>(null);
  const { t, zh, setLang } = useLang();

  useEffect(() => {
    setTheme(currentTheme());
    const onScroll = () => {
      const y = window.scrollY;
      setHidden(y > 240 && y > last.current + 4);
      if (y < last.current - 4 || y < 240) setHidden(false);
      last.current = y;
    };
    // a tap anywhere outside the bar closes its menus
    const onDown = (e: PointerEvent) => {
      if (bar.current && !bar.current.contains(e.target as Node)) {
        setOpen(false);
        setMore(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setMore(false);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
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
    <header className={s.bar} data-hidden={hidden || undefined} ref={bar}>
      <nav className={s.pill} aria-label="Main">
        <Link href="/" className={s.brand} aria-label={t("Wicket home", "Wicket 首页")}>
          <span className={s.mark} aria-hidden />
          Wicket
        </Link>
        <div className={s.links}>
          <Link href="/lists">{t("Lists", "名单")}</Link>
          <Link href="/keys">{t("Keys", "密钥")}</Link>
          <Link href="/humans">{t("Humans", "真人")}</Link>
          <Link href="/docs" data-docs="">
            {t("Docs", "文档")}
          </Link>
        </div>
        <div className={s.more}>
          <button
            className={s.moreBtn}
            onClick={() => {
              setMore((o) => !o);
              setOpen(false);
            }}
            aria-expanded={more}
            aria-haspopup="menu"
            aria-label={t("More pages", "更多页面")}
          >
            <span className={s.burger} aria-hidden>
              <i />
              <i />
              <i />
            </span>
            <span className={s.moreLabel}>{t("More", "更多")}</span>
            <span className={s.chev} data-open={more || undefined} aria-hidden />
          </button>
          <div className={`${s.menu} ${s.moreMenu}`} data-open={more || undefined} onClick={() => setMore(false)} role="menu">
            <div className={s.small}>
              <Link href="/lists">
                <b>{t("Lists", "名单")}</b> <span>{t("One entry per human, anywhere", "每人一次，用在任何地方")}</span>
              </Link>
              <Link href="/keys">
                <b>{t("Keys", "密钥")}</b> <span>{t("One API key per human", "每人一把 API 密钥")}</span>
              </Link>
              <Link href="/humans">
                <b>{t("Humans", "真人")}</b> <span>{t("Founding Humans badge", "创始真人徽章")}</span>
              </Link>
              <button className={s.menuLang} onClick={() => setLang(zh ? "en" : "zh")} lang={zh ? "en" : "zh-CN"}>
                <b>{zh ? "English" : "中文"}</b> <span>{zh ? "Switch to English" : "切换到中文"}</span>
              </button>
            </div>
            <Link href="/docs" className={s.docsItem}>
              <b>{t("Docs", "文档")}</b> <span>{t("How to build with Wicket", "如何用 Wicket 构建")}</span>
            </Link>
            <Link href="/#how">
              <b>{t("How it works", "工作原理")}</b> <span>{t("The seat, in five steps", "五步看懂席位")}</span>
            </Link>
            <Link href="/start">
              <b>{t("Get started", "上手")}</b> <span>{t("Agent ID, Developer Mode, gas", "Agent ID、开发者模式、Gas")}</span>
            </Link>
            <Link href="/#builders">
              <b>{t("Builders", "开发者")}</b> <span>{t("Use Wicket in your contract", "在你的合约里使用 Wicket")}</span>
            </Link>
            <Link href="/judges">
              <b>{t("For judges", "评委专页")}</b> <span>{t("Every claim with its proof", "每个说法都有证据")}</span>
            </Link>
            <a href={SITE.video} target="_blank" rel="noreferrer">
              <b>{t("Demo video", "演示视频")} ↗</b> <span>{t("1:51 on YouTube", "YouTube 上 1 分 51 秒")}</span>
            </a>
            <a href={SITE.github} target="_blank" rel="noreferrer">
              <b>GitHub ↗</b> <span>{t("Open source, MIT", "开源，MIT 许可")}</span>
            </a>
          </div>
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
        <Link href="/me" className={s.me}>
          <span className={s.meDot} aria-hidden />
          {t("My Wicket", "我的 Wicket")}
        </Link>
        <div className={s.add}>
          <button
            className={s.addBtn}
            onClick={() => {
              setOpen((o) => !o);
              setMore(false);
            }}
            aria-expanded={open}
          >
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
