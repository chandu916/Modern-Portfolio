"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { Children, useEffect, useRef, useState, type ReactNode } from "react";

export default function ProjectGallery({ children }: { children: ReactNode }) {
  const count = Children.count(children);
  const gallery = useRef<HTMLDivElement>(null);
  const sticky = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const jump = useRef<(index: number, behavior: ScrollBehavior) => void>(() => {});
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const root = gallery.current;
    const frame = sticky.current;
    const strip = track.current;
    if (!root || !frame || !strip || count < 2) return;

    const desktop = window.matchMedia(
      "(min-width: 901px) and (min-height: 580px) and (hover: hover) and (prefers-reduced-motion: no-preference)",
    );
    let step = 1;
    let top = 0;
    let pendingFrame = 0;
    let activeIndex = -1;

    function paint() {
      pendingFrame = 0;
      if (!root || !strip || !root.hasAttribute("data-horizontal")) return;
      const position = Math.max(0, Math.min(count - 1, (top - root.getBoundingClientRect().top) / step));
      strip.style.transform = `translate3d(${-position * 100}%, 0, 0)`;
      const index = Math.round(position);
      if (activeIndex !== index) {
        activeIndex = index;
        setCurrent(index);
      }
    }

    function onScroll() {
      if (!pendingFrame && root?.hasAttribute("data-horizontal")) {
        pendingFrame = requestAnimationFrame(paint);
      }
    }

    function size() {
      if (!root || !frame || !strip) return;
      root.toggleAttribute("data-horizontal", desktop.matches);
      root.style.height = "";
      if (desktop.matches) {
        top = parseFloat(getComputedStyle(frame).top);
        if (top + frame.offsetHeight <= window.innerHeight - 8) {
          step = Math.min(strip.clientWidth, window.innerHeight * 0.84);
          root.style.height = `${frame.offsetHeight + step * (count - 1)}px`;
          paint();
          return;
        }
      }
      root.removeAttribute("data-horizontal");
      strip.style.transform = "";
    }

    jump.current = (index, behavior) => {
      if (!root.hasAttribute("data-horizontal") || index < 0 || index >= count) return;
      window.scrollTo({
        top: window.scrollY + root.getBoundingClientRect().top - top + index * step,
        behavior,
      });
    };

    function alignHash() {
      const target = document.getElementById(window.location.hash.slice(1));
      if (!target || !strip || target.parentElement !== strip) return;
      jump.current(Array.from(strip.children).indexOf(target), "instant");
    }

    size();
    alignHash();
    const observer = new ResizeObserver(size);
    observer.observe(strip);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", size);
    window.addEventListener("hashchange", alignHash);
    desktop.addEventListener("change", size);
    return () => {
      cancelAnimationFrame(pendingFrame);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", size);
      window.removeEventListener("hashchange", alignHash);
      desktop.removeEventListener("change", size);
      root.removeAttribute("data-horizontal");
      root.style.height = "";
      strip.style.transform = "";
    };
  }, [count]);

  return (
    <div className="pf-gallery" ref={gallery}>
      <div className="pf-pin" ref={sticky}>
        <div className="pf-gallery-head">
          <h2 className="pf-display" id="pf-work-title">Selected <em>work.</em></h2>
          <div className="pf-controls" role="group" aria-label="Browse selected projects">
            <span aria-live="polite" aria-atomic="true">{current + 1} / {count}</span>
            <button type="button" aria-label="Previous project" aria-disabled={current === 0}
              onClick={() => jump.current(current - 1, "smooth")}><ArrowLeft size={19} aria-hidden="true" /></button>
            <button type="button" aria-label="Next project" aria-disabled={current === count - 1}
              onClick={() => jump.current(current + 1, "smooth")}><ArrowRight size={19} aria-hidden="true" /></button>
          </div>
        </div>
        <div className="pf-project-window">
          <div className="pf-projects" ref={track} onFocusCapture={(event) => {
            const card = event.target.closest("article");
            if (card) jump.current(Array.from(event.currentTarget.children).indexOf(card), "instant");
          }}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
