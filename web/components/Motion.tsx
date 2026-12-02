"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Smooth scrolling (Lenis, driven by GSAP's ticker so ScrollTrigger stays in sync), clip reveals
// for every .rv line, and the travelling 3D I. Loaded after first paint so nothing blocks content.
export function Motion() {
  const path = usePathname();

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

  // Reveals run per page.
  useEffect(() => {
    let dead = false;
    let kill: (() => void) | undefined;
    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (dead) return;
      gsap.registerPlugin(ScrollTrigger);
      const ctx = gsap.context(() => {
        const lines = gsap.utils.toArray<HTMLElement>(".rv > span");
        ScrollTrigger.batch(lines, {
          start: "top 92%",
          once: true,
          onEnter: (batch) => gsap.to(batch, { y: 0, duration: 1.1, ease: "expo.out", stagger: 0.07 }),
        });
        gsap.utils.toArray<HTMLElement>("[data-up]").forEach((el) => {
          gsap.from(el, {
            y: 40,
            opacity: 0,
            duration: 1.1,
            ease: "expo.out",
            scrollTrigger: { trigger: el, start: "top 90%", once: true },
          });
        });
      });
      requestAnimationFrame(() => ScrollTrigger.refresh());
      kill = () => ctx.revert();
    })();
    return () => {
      dead = true;
      kill?.();
    };
  }, [path]);

  return null;
}
