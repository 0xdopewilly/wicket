"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useLang } from "@/lib/i18n.tsx";

// Smooth scrolling (Lenis, driven by GSAP's ticker so ScrollTrigger stays in sync), clip reveals
// for every .rv line, and the travelling 3D I. Loaded after first paint so nothing blocks content.
export function Motion() {
  const path = usePathname();
  const { lang } = useLang();

  useEffect(() => {
    let dead = false;
    let stopStage: (() => void) | undefined;
    let destroyLenis: (() => void) | undefined;
    (async () => {
      const [{ gsap }, { ScrollTrigger }, { default: Lenis }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
        import("lenis"),
      ]);
      if (dead) return;
      gsap.registerPlugin(ScrollTrigger);
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!reduce) {
        const lenis = new Lenis({ lerp: 0.12, anchors: { offset: -20 } });
        (window as unknown as { __lenis?: unknown }).__lenis = lenis;
        lenis.on("scroll", ScrollTrigger.update);
        const raf = (t: number) => lenis.raf(t * 1000);
        gsap.ticker.add(raf);
        gsap.ticker.lagSmoothing(0);
        destroyLenis = () => {
          gsap.ticker.remove(raf);
          lenis.destroy();
        };
      }
      const { startStage } = await import("./stage.ts");
      if (!dead) stopStage = startStage();
    })();
    return () => {
      dead = true;
      stopStage?.();
      destroyLenis?.();
    };
  }, []);

  // Reveals run per page, and again when the language switches: the switched words can be new elements, so
  // those reveal too, while everything already on screen stays put (kill, not revert).
  const pathNow = useRef(path);
  pathNow.current = path;
  const seen = useRef<{ path: string; els: WeakSet<Element> }>({ path, els: new WeakSet() });
  useEffect(() => {
    let dead = false;
    let ctx: { kill: (revert?: boolean) => void; revert: () => void } | undefined;
    const runPath = path;
    if (seen.current.path !== path) seen.current = { path, els: new WeakSet() };
    const done = seen.current.els;
    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (dead) return;
      gsap.registerPlugin(ScrollTrigger);
      ctx = gsap.context(() => {
        // an element counts as done only once its reveal has finished, so a switch mid-reveal picks it up again
        const lines = gsap.utils.toArray<HTMLElement>(".rv > span").filter((el) => !done.has(el));
        ScrollTrigger.batch(lines, {
          start: "top 92%",
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, {
              y: 0,
              duration: 1.1,
              ease: "expo.out",
              stagger: 0.07,
              onComplete: () => batch.forEach((el) => done.add(el)),
            }),
        });
        gsap.utils.toArray<HTMLElement>("[data-up]").forEach((el) => {
          if (done.has(el)) return;
          gsap.fromTo(
            el,
            { y: 40, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 1.1,
              ease: "expo.out",
              scrollTrigger: { trigger: el, start: "top 90%", once: true },
              onComplete: () => done.add(el),
            },
          );
        });
      });
      requestAnimationFrame(() => ScrollTrigger.refresh());
    })();
    return () => {
      dead = true;
      if (pathNow.current === runPath) ctx?.kill(false);
      else ctx?.revert();
    };
  }, [path, lang]);

  return null;
}
