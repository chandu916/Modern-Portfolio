"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";

const sections = [
  { label: "Home", hash: "#home" },
  { label: "Work", hash: "#projects" },
  { label: "Experience", hash: "#experience" },
  { label: "About", hash: "#about" },
];

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    header.current?.querySelector<HTMLAnchorElement>(".mast-nav a")?.focus();
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const outside = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) setOpen(false);
    };
    const close = () => setOpen(false);
    const desktop = matchMedia("(min-width: 701px)");
    desktop.addEventListener("change", close);
    window.addEventListener("keydown", dismiss);
    window.addEventListener("pointerdown", outside);
    return () => {
      desktop.removeEventListener("change", close);
      window.removeEventListener("keydown", dismiss);
      window.removeEventListener("pointerdown", outside);
    };
  }, [open]);

  return (
    <header className="masthead" ref={header} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <div className="mast-inner">
        <a href="#home" className="signature" aria-label="Chandhan Madapakula, home" onClick={() => setOpen(false)}>
          <svg className="monogram" aria-hidden="true" viewBox="0 0 66 30" fill="currentColor">
            <path d="M28 6.8 23.4 11a9.1 9.1 0 1 0 0 8l4.6 4.2a15 15 0 1 1 0-16.4Z" />
            <path d="M31 29V1h6.6l10.7 15.4L59 1h6.5v28H59V11.6L48.3 26 37.5 11.6V29Z" />
          </svg>
        </a>
        <nav aria-label="Portfolio" id="site-nav" className="mast-nav" data-open={open}>
          {sections.map(item => <a href={item.hash} key={item.hash} onClick={() => setOpen(false)}>{item.label}</a>)}
        </nav>
        <div className="mast-actions">
          <a className="mast-contact" href="#contact" onClick={() => setOpen(false)}>Get in touch <ArrowUpRight size={16} /></a>
          <button ref={button} className="menu-toggle" aria-label={open ? "Close navigation" : "Open navigation"} aria-controls="site-nav" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}
