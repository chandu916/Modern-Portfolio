"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowDownToLine, ArrowLeftRight, ChevronLeft, ChevronRight, Image as Picture, Minus,
  Move3D, PersonStanding, Plus, RotateCcw, ScanFace, X,
} from "lucide-react";
import portrait from "../assets/portrait.webp";
import { turntable, neutral, type View } from "./turntable";

const revision = "portrait-2";
const model = `../models/chandhan.glb?v=${revision}`;
const angles = ["Front", "Right", "Back", "Left"];
const degrees = (x: number) => ((x % 360) + 360) % 360;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const renderPath = (angle: number, full = false) =>
  `../models/views/${full ? "full-" : ""}${degrees(Math.round(angle / 45) * 45)}.webp?v=${revision}`;

export default function AvatarViewer() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Awaited<ReturnType<typeof turntable>> | null>(null);
  const current = useRef(neutral);
  const [view, setView] = useState(neutral);
  const [reference, setReference] = useState(false);
  const [mode, setMode] = useState<"loading" | "live" | "fallback">("loading");
  const pending = useRef(0);

  const update = useCallback((change: Partial<View>) => {
    const next = { ...current.current, ...change };
    next.angle = degrees(next.angle);
    next.zoom = clamp(next.zoom, .75, 2.5);
    next.elevation = clamp(next.elevation, -42, 65);
    current.current = next;
    if (!pending.current) pending.current = requestAnimationFrame(() => {
      pending.current = 0;
      engine.current?.show(current.current);
      setView(current.current);
    });
  }, []);

  useEffect(() => {
    const target = canvas.current!;
    const abort = new AbortController();
    const options = { signal: abort.signal };
    const fallback = () => {
      engine.current?.dispose();
      engine.current = null;
      setMode("fallback");
    };
    target.addEventListener("webglcontextlost", fallback, options);
    turntable(target, model, abort.signal).then(stage => {
      if (abort.signal.aborted) return stage.dispose();
      engine.current = stage;
      stage.show(current.current);
      setMode("live");
    }).catch(() => { if (!abort.signal.aborted) fallback(); });

    const points = new Map<number, PointerEvent>();
    function span() {
      const [a, b] = points.values();
      return Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY));
    }
    target.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      target.setPointerCapture(event.pointerId);
      points.set(event.pointerId, event);
    }, options);
    target.addEventListener("pointermove", event => {
      const prev = points.get(event.pointerId);
      if (!prev) return;
      const existing = current.current;
      if (points.size === 2) {
        const before = span();
        points.set(event.pointerId, event);
        update({ zoom: existing.zoom * span() / before });
      } else {
        points.set(event.pointerId, event);
        update({
          angle: existing.angle + (event.clientX - prev.clientX) * 245 / Math.min(target.clientWidth, 800),
          elevation: existing.elevation + (event.clientY - prev.clientY) * 135 / target.clientHeight,
        });
      }
    }, options);
    target.addEventListener("lostpointercapture", event => points.delete(event.pointerId), options);
    target.addEventListener("wheel", event => {
      event.preventDefault();
      update({ zoom: current.current.zoom * Math.exp(-event.deltaY * .0014) });
    }, { ...options, passive: false });
    window.addEventListener("keydown", e => {
      if (e.key === "Escape") setReference(false);
    }, options);
    return () => {
      abort.abort();
      cancelAnimationFrame(pending.current);
      pending.current = 0;
      engine.current?.dispose();
      engine.current = null;
    };
  }, [update]);

  const direction = mode === "live" ? degrees(Math.round(view.angle)) : degrees(Math.round(view.angle / 45) * 45);
  const turn = (by: number) => update({ angle: (mode === "live" ? current.current.angle : direction) + by });
  const zoom = (factor: number) => update({ zoom: current.current.zoom * factor });

  return (
    <main className="avatar-view" data-mode={mode} data-full={view.full} data-reference={reference}>
      <div className="model-stage">
        {mode !== "live" && <div className="angle-poster" aria-hidden style={{
          backgroundImage: `url(${renderPath(direction, view.full)})`, transform: `scale(${view.zoom})`,
        }} />}
        <canvas ref={canvas} aria-label="Chandhan in 3D. Use arrow keys to rotate, plus and minus to zoom and Home to reset."
          tabIndex={0} onDoubleClick={() => update(neutral)}
          onKeyDown={e => {
            switch (e.key) {
              case "ArrowLeft": turn(mode === "live" ? -10 : -45); break;
              case "ArrowRight": turn(mode === "live" ? 10 : 45); break;
              case "ArrowUp": update({ elevation: view.elevation + 8 }); break;
              case "ArrowDown": update({ elevation: view.elevation - 8 }); break;
              case "=": case "+": zoom(1.15); break;
              case "-": zoom(1 / 1.15); break;
              case "Home": update(neutral); break;
              default: return;
            }
            e.preventDefault();
          }} />
      </div>
      <header className="avatar-top">
        <div className="studio-brand">
          <svg aria-label="CM" role="img" width="45" viewBox="0 0 66 30" fill="currentColor">
            <path d="M28 6.8 23.4 11a9.1 9.1 0 1 0 0 8l4.6 4.2a15 15 0 1 1 0-16.4Z" />
            <path d="M31 29V1h6.6l10.7 15.4L59 1h6.5v28H59V11.6L48.3 26 37.5 11.6V29Z" />
          </svg>
          <span>Avatar Studio</span>
        </div>
        <div className="avatar-links">
          <button onClick={() => setReference(!reference)} title="Compare with the original" aria-label="Reference" aria-expanded={reference}>
            <Picture size={17} /><span>Reference</span>
          </button>
          <a href={model} download="Chandhan.glb" title="Download GLB" aria-label="Download GLB">
            <ArrowDownToLine size={16} /> <span>Download GLB</span>
          </a>
        </div>
      </header>
      <div className="model-intro">
        <div className="model-title">
          <div className="model-tag"><span /> 360° preview</div>
          <h1>Chandhan<br /> Madapakula</h1>
        </div>
        <div className="framing" role="group" aria-label="Framing">
          <button aria-pressed={!view.full} onClick={() => update({ full: false, zoom: 1, elevation: 0 })}>
            <ScanFace size={17} />Portrait
          </button>
          <button aria-pressed={view.full} onClick={() => update({ full: true, zoom: 1, elevation: 0 })}>
            <PersonStanding size={18} />Full body
          </button>
        </div>
      </div>
      {reference && <aside className="original" aria-label="Original avatar">
        <div>Original avatar<button onClick={() => setReference(false)} aria-label="Close reference"><X size={18} /></button></div>
        <Image alt="Original front-facing avatar" src={portrait} priority sizes="280px" />
      </aside>}
      <div className="view-presets" role="group" aria-label="View angle">
        {angles.map((label, i) => <button key={label} aria-label={label + " view"}
          aria-pressed={direction === i * 90} onClick={() => update({ angle: i * 90, elevation: 0 })}>
          <span aria-hidden>{label}</span>
          <i style={{ backgroundImage: `url(${renderPath(i * 90)})` }} />
        </button>)}
      </div>
      <div className="avatar-help">
        <Move3D size={18} />Drag to rotate <span>·</span> <span className="desktop-zoom">Scroll</span><span className="touch-zoom">Pinch</span> to zoom
      </div>
      {mode !== "live" && <div className="viewer-message" role="status">
        {mode === "loading" ? "Loading 3D model…" : "Showing 8 rendered views"}
      </div>}
      <div className="angle-selector">
        <button aria-label="Rotate left" onClick={() => turn(-45)}><ChevronLeft size={19} /></button>
        <div className="angle-value">
          <div className="scale" aria-hidden>
            <div style={{ transform: `translateX(${-(direction % 45) * 2}px)` }} />
          </div>
          <output aria-label="Rotation"><ArrowLeftRight size={13} />{direction}°</output>
        </div>
        <button aria-label="Rotate right" onClick={() => turn(45)}><ChevronRight size={19} /></button>
      </div>
      <div className="avatar-tools">
        <button aria-label="Zoom out" disabled={view.zoom <= .75} onClick={() => zoom(.83)}><Minus size={17} /></button>
        <button aria-label="Zoom in" disabled={view.zoom >= 2.5} onClick={() => zoom(1.2)}><Plus size={17} /></button>
        <button aria-label="Reset view" title="Reset view" onClick={() => update(neutral)}><RotateCcw size={16} /></button>
      </div>
    </main>
  );
}
