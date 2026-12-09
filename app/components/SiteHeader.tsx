"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";

const sections = [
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
          <span className="monogram" aria-hidden="true">CM</span>
        </a>
        <nav aria-label="Portfolio" id="site-nav" className="mast-nav" data-open={open}>
          {sections.map(item => <a href={item.hash} key={item.hash} onClick={() => setOpen(false)}>{item.label}</a>)}
        </nav>
        <div className="mast-actions">
          <a className="mast-contact" href="#contact" onClick={() => setOpen(false)}>Get in touch <ArrowUpRight size={14} /></a>
          <button ref={button} className="menu-toggle" aria-label={open ? "Close navigation" : "Open navigation"} aria-controls="site-nav" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}
