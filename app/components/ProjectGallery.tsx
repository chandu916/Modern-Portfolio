"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { Children, useEffect, useRef, useState, type ReactNode } from "react";

export default function ProjectGallery({ children }: { children: ReactNode }) {
  const count = Children.count(children);
  const gallery = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const jump = useRef<(index: number, behavior?: ScrollBehavior) => void>(() => {});
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const root = gallery.current;
    const stage = pin.current;
    const strip = track.current;
    if (!root || !stage || !strip || count < 2) return;

    const slides = Array.from(strip.querySelectorAll<HTMLElement>(".pf-project"));
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let step = 0;
    let active = 0;
    let position = 0;
    let target = 0;
    let frame = 0;
    let settle = 0;
    let lastTime = 0;

    function display(value: number) {
      position = value;
      root?.style.setProperty("--gallery-position", value.toFixed(4));
      const index = Math.round(value);
      if (index !== active) {
        active = index;
        slides.forEach((card, i) => { card.inert = i !== active; });
        setCurrent(active);
      }
    }

    function animate(now: number) {
      frame = 0;
      const delta = Math.min(48, now - lastTime);
      lastTime = now;
      if (Math.abs(target - position) < .001) {
        display(target);
        return;
      }
      display(position + (target - position) * (1 - Math.exp(-delta / 82)));
      frame = requestAnimationFrame(animate);
    }

    function move(value: number) {
      target = value;
      if (!frame && position !== target) {
        lastTime = performance.now();
        frame = requestAnimationFrame(animate);
      }
    }

    // Settle the display without moving the page or capturing wheel/touch scrolling.
    function scroll() {
      resetTilt();
      if (!step || !root) return;
      const raw = Math.max(0, Math.min(count - 1, -root.getBoundingClientRect().top / step));
      const base = Math.floor(raw);
      const fraction = raw - base;
      move(base + fraction * fraction * (3 - 2 * fraction));
      clearTimeout(settle);
      if (fraction) settle = window.setTimeout(() => move(Math.round(raw)), 155);
    }

    function size() {
      if (!root || !stage) return;
      clearTimeout(settle);
      cancelAnimationFrame(frame);
      frame = 0;
      root.toggleAttribute("data-carousel", !reduced.matches);
      // Short landscape and zoomed pages can still use the arrows and swipe.
      const fits = stage.offsetHeight <= window.innerHeight + 1;
      step = !reduced.matches && fits ? Math.round(stage.offsetHeight * .91) : 0;
      root.toggleAttribute("data-horizontal", step > 0);
      root.style.height = step ? `${stage.offsetHeight + step * (count - 1)}px` : "";
      slides.forEach((card, i) => { card.inert = !reduced.matches && i !== active; });
      display(active);
      scroll();
    }

    jump.current = (index, behavior = "smooth") => {
      if (reduced.matches || index < 0 || index >= count) return;
      clearTimeout(settle);
      if (step) {
        const top = window.scrollY + root.getBoundingClientRect().top + step * index;
        window.scrollTo({ top, behavior });
      } else if (behavior === "instant") {
        display(index);
      } else {
        move(index);
      }
    };

    function alignHash() {
      const index = slides.findIndex(card => card.id === location.hash.slice(1));
      if (index >= 0) jump.current(index, "instant");
    }

    let start: { x: number; y: number } | undefined;
    function tilt(event: PointerEvent) {
      if (event.pointerType !== "mouse" || !strip || reduced.matches) return;
      const art = (event.target as Element).closest(".pf-art");
      if (!art) {
        resetTilt();
        return;
      }
      const box = art.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - .5;
      const y = (event.clientY - box.top) / box.height - .5;
      strip.style.setProperty("--pitch", -y * 12 + "deg");
      strip.style.setProperty("--yaw", x * 14 + "deg");
    }
    function resetTilt() {
      strip?.style.removeProperty("--pitch");
      strip?.style.removeProperty("--yaw");
    }
    function begin(event: PointerEvent) {
      if (reduced.matches || !event.isPrimary || event.button !== 0 ||
          (event.target as Element).closest("a,button")) return;
      start = { x: event.clientX, y: event.clientY };
      strip?.setPointerCapture(event.pointerId);
    }
    function finish(event: PointerEvent) {
      if (!start || !event.isPrimary) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      start = undefined;
      if (Math.abs(dx) > Math.max(38, Math.abs(dy) * 1.4)) jump.current(active - Math.sign(dx));
    }
    function cancel() { start = undefined; }

    size();
    alignHash();
    const observer = new ResizeObserver(size);
    observer.observe(stage);
    strip.addEventListener("pointermove", tilt, { passive: true });
    strip.addEventListener("pointerleave", resetTilt);
    strip.addEventListener("pointerdown", begin);
    strip.addEventListener("pointerup", finish);
    strip.addEventListener("pointercancel", cancel);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", size);
    window.addEventListener("hashchange", alignHash);
    reduced.addEventListener("change", size);
    return () => {
      clearTimeout(settle);
      cancelAnimationFrame(frame);
      observer.disconnect();
      strip.removeEventListener("pointermove", tilt);
      strip.removeEventListener("pointerleave", resetTilt);
      strip.removeEventListener("pointerdown", begin);
      strip.removeEventListener("pointerup", finish);
      strip.removeEventListener("pointercancel", cancel);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", size);
      window.removeEventListener("hashchange", alignHash);
      reduced.removeEventListener("change", size);
      slides.forEach(card => { card.inert = false; });
      root.removeAttribute("data-carousel");
      root.removeAttribute("data-horizontal");
      root.style.height = "";
    };
  }, [count]);

  return (
    <div className="pf-gallery" ref={gallery} role="region" aria-labelledby="pf-work-title"
      onKeyDown={event => {
        if (event.altKey || event.metaKey || event.ctrlKey) return;
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        if (!event.currentTarget.hasAttribute("data-carousel")) return;
        event.preventDefault();
        const direction = event.key === "ArrowRight" ? 1 : -1;
        if (track.current?.contains(event.target as Node)) {
          const buttons = pin.current?.querySelectorAll("button");
          buttons?.[direction === 1 ? 1 : 0].focus({ preventScroll: true });
        }
        jump.current(current + direction);
      }}>
      <div className="pf-pin" ref={pin}>
        <div className="pf-gallery-head">
          <h2 className="pf-display" id="pf-work-title">Selected <em>work.</em></h2>
          <div className="pf-controls" role="group" aria-label="Browse selected projects">
            <span aria-live="polite" aria-atomic="true">
              {String(current + 1).padStart(2, "0")}
              <span aria-hidden="true" className="pf-progress">
                <i style={{ width: `${100 / count}%` }} />
              </span>
              <span className="pf-total">/ {String(count).padStart(2, "0")}</span>
            </span>
            <button type="button" aria-label="Previous project" aria-disabled={current === 0}
              onClick={() => jump.current(current - 1)}><ArrowLeft size={21} aria-hidden="true" /></button>
            <button type="button" aria-label="Next project" aria-disabled={current === count - 1}
              onClick={() => jump.current(current + 1)}><ArrowRight size={21} aria-hidden="true" /></button>
          </div>
        </div>
        <div className="pf-projects" ref={track}>
          {children}
        </div>
      </div>
    </div>
  );
}
