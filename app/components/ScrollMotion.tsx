"use client";

import { useEffect } from "react";

export default function ScrollMotion() {
  useEffect(() => {
    const header = document.querySelector<HTMLElement>(".masthead");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const panels = document.querySelectorAll<HTMLElement>("[data-reveal]");
    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>(".mast-nav a, .mast-contact"));
    const sections = links.map(link => document.querySelector<HTMLElement>(link.hash)!);
    const career = document.querySelector<HTMLElement>(".pf-experience")!;
    const stage = career.querySelector<HTMLElement>(".pf-career")!;
    const roles = Array.from(career.querySelectorAll("article"));
    let frame = 0;
    let active = -1;
    let settle = 0;

    function updateScroll() {
      frame = 0;
      clearTimeout(settle);
      const center = innerHeight * .5;
      const bounds = career.getBoundingClientRect();
      header?.toggleAttribute("data-scrolled", window.scrollY > innerHeight * .65);
      const index = sections.findIndex(section => {
        const box = section.getBoundingClientRect();
        return box.top <= center && box.bottom > center;
      });
      if (active !== index) {
        active = index;
        links.forEach((link, i) => {
          if (i === index) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        });
      }

      if (!career.hasAttribute("data-timeline") || bounds.bottom < 0 || bounds.top > innerHeight) return;
      const range = Math.max(1, bounds.height - stage.clientHeight);
      const fraction = Math.max(0, Math.min(1, -bounds.top / range));
      // A brief hold on either side of each role lets the timeline be read in motion.
      const place = fraction * (roles.length - 1);
      const t = Math.min(1, Math.max(0, (place % 1 - .15) / .7));
      const position = Math.floor(place) + t * t * (3 - 2 * t);
      stage.style.setProperty("--career-position", position.toFixed(4));
      stage.style.setProperty("--career-travel", fraction.toFixed(4));
      if (position % 1) {
        settle = window.setTimeout(() => {
          stage.style.setProperty("--career-position", String(Math.round(position)));
        }, 170);
      }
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
      career.toggleAttribute("data-timeline", !reduced.matches);
      if (stage.offsetHeight > innerHeight + 1) career.removeAttribute("data-timeline");
      queueScroll();
    }

    configure();
    // On deep links, the browser can anchor before the sticky tracks acquire
    // their scroll ranges. Restore the section once both tracks are measured.
    const initialHash = location.hash;
    const anchor = requestAnimationFrame(() => {
      if (!initialHash || initialHash !== location.hash || initialHash.startsWith("#project-")) return;
      const section = document.getElementById(initialHash.slice(1));
      section?.scrollIntoView({ behavior: "instant", block: "start" });
    });
    window.addEventListener("scroll", queueScroll, { passive: true });
    window.addEventListener("resize", configure);
    reduced.addEventListener("change", configure);
    return () => {
      observer.disconnect();
      panels.forEach(panel => panel.removeAttribute("data-waiting"));
      window.removeEventListener("scroll", queueScroll);
      window.removeEventListener("resize", configure);
      reduced.removeEventListener("change", configure);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(anchor);
      clearTimeout(settle);
    };
  }, []);
  return null;
}
