"use client";

import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";

export default function Opening() {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    if (!dialog || preference.matches || location.hash || window.scrollY > 8) return;
    try {
      if (sessionStorage.getItem("portfolio-intro-seen")) return;
    } catch { /* The intro also works without browser storage. */ }

    dialog.showModal();
    const close = () => {
      dialog.close();
      try { sessionStorage.setItem("portfolio-intro-seen", "yes"); } catch { /* Optional. */ }
    };
    const timer = window.setTimeout(close, 2450);
    dialog.addEventListener("click", close);
    dialog.addEventListener("wheel", close, { passive: true });
    dialog.addEventListener("touchmove", close, { passive: true });
    dialog.addEventListener("cancel", close);
    preference.addEventListener("change", close);
    return () => {
      window.clearTimeout(timer);
      dialog.removeEventListener("click", close);
      dialog.removeEventListener("wheel", close);
      dialog.removeEventListener("touchmove", close);
      dialog.removeEventListener("cancel", close);
      preference.removeEventListener("change", close);
      dialog.close();
    };
  }, []);

  return (
    <dialog ref={ref} className="opening-dialog" aria-labelledby="opening-title">
      <div className="opening-message">
        <p id="opening-title">Hello, I’m <em>Chandhan.</em></p>
        <p>I build and test software in Bengaluru.</p>
      </div>
      <button type="button" className="opening-skip">Skip intro <ArrowRight size={15} /></button>
    </dialog>
  );
}
