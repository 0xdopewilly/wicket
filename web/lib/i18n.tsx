"use client";

/**
 * English / 简体中文. Binance's Agent ID community and many of its judges read Chinese, so every page a member
 * or a judge lands on comes in both. Text sits next to the English it translates: `t("Get my ticket", "领取入场券")`.
 *
 * The language is picked before first paint by LANG_INIT (lib/lang-init.ts): `?lang=zh|en` in a link, then the
 * visitor's saved choice, then the browser language. The server always renders English; a Chinese visitor's page
 * stays hidden (html[data-lang-pending]) until this provider has switched it, so English never flashes.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { LANG_KEY } from "./lang-init.ts";

export type Lang = "en" | "zh";

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: "en", setLang: () => {} });

export function LangProvider({ children }: { children: React.ReactNode }) {
  // null until mounted: the first client render must match the server's English
  const [picked, setPicked] = useState<Lang | null>(null);
  const lang: Lang = picked ?? "en";

  useEffect(() => {
    setPicked(document.documentElement.dataset.lang === "zh" ? "zh" : "en");
  }, []);

  useEffect(() => {
    if (!picked) return;
    const d = document.documentElement;
    d.lang = picked === "zh" ? "zh-CN" : "en";
    d.dataset.lang = picked;
    // reveal once the switched text has painted
    requestAnimationFrame(() => requestAnimationFrame(() => delete d.dataset.langPending));
  }, [picked]);

  const setLang = useCallback((l: Lang) => {
    setPicked(l);
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {}
    window.dispatchEvent(new CustomEvent("wicket-lang", { detail: l }));
  }, []);

  const v = useMemo(() => ({ lang, setLang }), [lang, setLang]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

/** `t(en, zh)` picks the visitor's language; works for strings and JSX alike. */
export function useLang() {
  const { lang, setLang } = useContext(Ctx);
  const t = useCallback(<V,>(en: V, zh: V): V => (lang === "zh" ? zh : en), [lang]);
  return { lang, setLang, t, zh: lang === "zh" };
}

/** For server components: `<T en={<>Hello</>} zh={<>你好</>} />`. */
export function T({ en, zh }: { en: React.ReactNode; zh: React.ReactNode }) {
  const { lang } = useLang();
  return <>{lang === "zh" ? zh : en}</>;
}
