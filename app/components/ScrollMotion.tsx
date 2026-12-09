"use client";

import { useEffect } from "react";

export default function ScrollMotion() {
  useEffect(() => {
    const hero = document.querySelector<HTMLElement>(".opening");
    const header = document.querySelector<HTMLElement>(".masthead");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const panels = document.querySelectorAll<HTMLElement>("[data-reveal]");
    let frame = 0;

    function updateScroll() {
      frame = 0;
      const y = window.scrollY;
      header?.toggleAttribute("data-scrolled", y > 32);
      if (!hero || reduced.matches || y > hero.offsetHeight + window.innerHeight) return;
      const travel = Math.min(y / Math.max(window.innerHeight, 1), 1);
      hero.style.setProperty("--hero-travel", travel.toFixed(3));
    }
    function queueScroll() {
      if (!frame) frame = requestAnimationFrame(updateScroll);
    }
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.removeAttribute("data-waiting");
          observer.unobserve(entry.target);
        }
      }
    }, { rootMargin: "0px 0px -3% 0px" });

    function configure() {
      observer.disconnect();
      panels.forEach(panel => {
        panel.removeAttribute("data-waiting");
        if (!reduced.matches && panel.getBoundingClientRect().top >= window.innerHeight) {
          panel.setAttribute("data-waiting", "");
          observer.observe(panel);
        }
      });
      hero?.style.removeProperty("--hero-travel");
      updateScroll();
    }

    configure();
    window.addEventListener("scroll", queueScroll, { passive: true });
    window.addEventListener("resize", queueScroll);
    reduced.addEventListener("change", configure);
    return () => {
      observer.disconnect();
      panels.forEach(panel => panel.removeAttribute("data-waiting"));
      window.removeEventListener("scroll", queueScroll);
      window.removeEventListener("resize", queueScroll);
      reduced.removeEventListener("change", configure);
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
