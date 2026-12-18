"use client";

import Image from "next/image";
import { useEffect, useEffectEvent, useRef } from "react";
import still from "./sculpture.webp";

type SculptureProps = {
  paused?: boolean;
  onLiveChange?: (live: boolean) => void;
};

export default function Sculpture({ paused = false, onLiveChange }: SculptureProps) {
  const notify = useEffectEvent((live: boolean) => onLiveChange?.(live));
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stillRef = useRef<HTMLImageElement>(null);
  const pausedRef = useRef(paused);
  const invalidate = useRef<(() => void) | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
    invalidate.current?.();
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const poster = stillRef.current;
    if (!canvas || !poster) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    let nearScene = false;
    let release: (() => void) | undefined;
    let generation = 0;
    let showingLive = false;
    function displayLive(live: boolean) {
      if (disposed || !canvas || !poster || showingLive === live) return;
      showingLive = live;
      canvas.style.visibility = live ? "visible" : "hidden";
      poster.style.visibility = live ? "hidden" : "visible";
      notify(live);
    }

    async function setup() {
      const version = ++generation;
      release?.();
      release = undefined;
      invalidate.current = null;
      displayLive(false);
      if (disposed || !nearScene || motion.matches || !canvas || !poster) return;

      const { createMesh, vertexSource, fragmentSource } = await import("./sculpture-mesh");
      if (disposed || version !== generation) return;
      const gl = canvas.getContext("webgl", {
        alpha: true,
        antialias: true,
        depth: true,
        powerPreference: "low-power",
      });
      if (!gl || gl.isContextLost()) return;

      const program = gl.createProgram();
      if (!program) return;
      const vertex = gl.createShader(gl.VERTEX_SHADER);
      const fragment = gl.createShader(gl.FRAGMENT_SHADER);
      const vertexBuffer = gl.createBuffer();
      const indexBuffer = gl.createBuffer();
      function freeResources() {
        gl?.deleteShader(vertex);
        gl?.deleteShader(fragment);
        gl?.deleteBuffer(vertexBuffer);
        gl?.deleteBuffer(indexBuffer);
        gl?.deleteProgram(program);
      }
      if (!vertex || !fragment || !vertexBuffer || !indexBuffer) {
        freeResources();
        return;
      }

      gl.shaderSource(vertex, vertexSource);
      gl.shaderSource(fragment, fragmentSource);
      gl.compileShader(vertex);
      gl.compileShader(fragment);
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        freeResources();
        return;
      }

      const { vertices, indices } = createMesh();
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      for (const [name, size, offset] of [["position", 3, 0], ["normal", 3, 12], ["uv", 2, 24]] as const) {
        const location = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, 32, offset);
      }
      const tilt = gl.getUniformLocation(program, "tilt");
      const angle = gl.getUniformLocation(program, "turn");
      const aspect = gl.getUniformLocation(program, "aspect");
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);

      let frame = 0;
      let inView = false;
      let width = 1;
      let height = 1;
      let lastTime = 0;
      let turn = 0;
      let tiltX = 0;
      let tiltY = 0;
      let targetX = 0;
      let targetY = 0;
      const stage = canvas.closest<HTMLElement>(".sculpture-stage");

      function aim(event: PointerEvent) {
        if (!stage || event.pointerType !== "mouse" || pausedRef.current || !inView) return;
        const bounds = stage.getBoundingClientRect();
        targetX = ((event.clientX - bounds.left) / bounds.width - 0.5) * 0.52;
        targetY = ((event.clientY - bounds.top) / bounds.height - 0.5) * 0.34;
        schedule();
      }

      function center() {
        targetX = 0;
        targetY = 0;
        if (!pausedRef.current) schedule();
      }

      function paint(now: number) {
        frame = 0;
        if (!gl || !canvas || !poster || !inView || document.hidden) return;
        const bounds = canvas.getBoundingClientRect();
        const progress = (window.innerHeight - bounds.top) / (window.innerHeight + bounds.height);
        const target = Math.max(0, Math.min(1, progress)) * 1.2;
        const elapsed = Math.min(now - lastTime, 64);
        if (!pausedRef.current) {
          const blend = 1 - Math.exp(-elapsed / 88);
          turn += (target - turn) * blend;
          tiltX += (targetX - tiltX) * blend;
          tiltY += (targetY - tiltY) * blend;
        }
        lastTime = now;
        gl.viewport(0, 0, width, height);
        gl.uniform2f(aspect, Math.min(1, height / width), Math.min(1, width / height));
        gl.uniform1f(angle, turn);
        gl.uniform2f(tilt, tiltX, tiltY);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
        displayLive(true);
        if (!pausedRef.current && Math.max(Math.abs(target - turn), Math.abs(targetX - tiltX), Math.abs(targetY - tiltY)) > 0.0015) schedule();
      }
      function schedule() {
        if (!frame && inView && !document.hidden) frame = requestAnimationFrame(paint);
      }
      function onScroll() {
        if (!pausedRef.current) schedule();
      }
      function resize() {
        if (!canvas) return;
        const density = Math.min(window.devicePixelRatio || 1, 2, 1600 / Math.max(1, canvas.clientWidth, canvas.clientHeight));
        width = Math.max(1, Math.round(canvas.clientWidth * density));
        height = Math.max(1, Math.round(canvas.clientHeight * density));
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        schedule();
      }
      const size = new ResizeObserver(resize);
      size.observe(canvas);
      const observer = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        if (inView) resize();
      });
      observer.observe(canvas);
      stage?.addEventListener("pointermove", aim, { passive: true });
      stage?.addEventListener("pointerleave", center);
      window.addEventListener("scroll", onScroll, { passive: true });
      document.addEventListener("visibilitychange", schedule);
      invalidate.current = schedule;
      release = () => {
        cancelAnimationFrame(frame);
        stage?.removeEventListener("pointermove", aim);
        stage?.removeEventListener("pointerleave", center);
        size.disconnect();
        observer.disconnect();
        window.removeEventListener("scroll", onScroll);
        document.removeEventListener("visibilitychange", schedule);
        freeResources();
      };
    }

    function start() {
      void setup().catch(() => displayLive(false));
    }
    function lost(event: Event) {
      event.preventDefault();
      generation++;
      release?.();
      release = undefined;
      invalidate.current = null;
      displayLive(false);
    }
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", start);
    motion.addEventListener("change", start);
    const proximity = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      nearScene = true;
      proximity.disconnect();
      start();
    }, { rootMargin: "240px" });
    proximity.observe(canvas);
    return () => {
      proximity.disconnect();
      disposed = true;
      release?.();
      invalidate.current = null;
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", start);
      motion.removeEventListener("change", start);
    };
  }, []);

  return (
    <div aria-hidden="true" style={{ width: "100%", height: "100%", position: "relative", pointerEvents: "none" }}>
      <Image ref={stillRef} src={still} alt="" fill sizes="(max-width: 700px) 70vw, 24rem" style={{ objectFit: "contain" }} />
      <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", visibility: "hidden" }} />
    </div>
  );
}
