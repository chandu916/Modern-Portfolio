import { createRoutine, smooth, studioClock, type Action, type Activity } from "./routine";
import type { createStudio } from "./model";

export function animate(
  room: HTMLElement,
  change: (current: Activity) => void,
  onPause: (paused: boolean) => void,
  onBedtime: (bedtime: boolean) => void,
) {
  const canvas = room.querySelector("canvas")!;
  const clockLabel = room.querySelector("time")!;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const abort = new AbortController();
  const { signal } = abort;
  let model: Awaited<ReturnType<typeof createStudio>> | undefined;
  let clock = studioClock();
  let paused = reduced.matches;
  let visible = false;
  let frame = 0, previous = 0, timer = 0;
  let mouseX = 0, mouseY = 0, scroll = 0;
  let loading = true;
  let lost = false;
  let current: Activity = "idle";
  const routine = createRoutine(activity => {
    current = activity;
    change(activity);
  }, clock.night, paused);
  const intro = !paused && !location.hash && scrollY < 5;
  room.toggleAttribute("data-skip", !intro);
  const begin = performance.now() + (intro ? 1550 : 0);

  function render(now: number) {
    frame = 0;
    if (!visible || document.hidden || signal.aborted) return;
    const active = !paused && !loading && now > begin;
    const dt = active && previous ? Math.min(.09, Math.max(0, (now - previous) / 1000)) : 0;
    previous = now;
    const pose = routine.advance(dt, mouseX, mouseY);
    const bed = smooth(0, 2.5, pose.glasses + pose.bed);
    const pan = smooth(1, 7.84, pose.bed) - .43 * pose.code;
    const day = clock.daylight * (1 - bed);
    const night = Math.max(bed, clock.darkness);
    if (model && !lost) {
      model.draw(pose, day, night);
      canvas.toggleAttribute("data-live", true);
    }
    const progress = Math.min(1, Math.max(0, window.scrollY / room.clientHeight));
    scroll += (progress - scroll) * (1 - Math.exp(-dt * 5));
    if (!paused) {
      room.style.setProperty("--travel", scroll.toFixed(4));
      room.style.setProperty("--pan", (pose.lookX * 11).toFixed(2) + "px");
      room.style.setProperty("--tilt", (pose.lookY * 7).toFixed(2) + "px");
    }
    room.style.setProperty("--day", day.toFixed(3));
    room.style.setProperty("--night", night.toFixed(3));
    room.style.setProperty("--slide", pan.toFixed(3));
    room.toggleAttribute("data-hi", pose.wave > .53);
    room.toggleAttribute("data-away", pose.bed > .12);
    if (paused || loading) return;
    // Resting poses only need a few frames for breathing, except during a
    // blink or while the head is catching up to the visitor's gaze.
    const resting = current === "sleep" || (current === "idle" && !pose.blink
      && Math.abs(pose.lookX - mouseX) + Math.abs(pose.lookY - mouseY) < .008);
    if (resting) timer = window.setTimeout(schedule, current === "sleep" ? 60 : 32);
    else schedule();
  }
  function schedule() {
    clearTimeout(timer);
    if (visible && !frame && !signal.aborted && !document.hidden) frame = requestAnimationFrame(render);
  }
  function pause(value: boolean) {
    paused = value;
    previous = 0;
    onPause(paused);
    schedule();
  }
  function select(action: Action | "bedtime" | "wake") {
    routine.select(action, paused && reduced.matches);
    onBedtime(routine.inBedroom);
    if (!reduced.matches) pause(false);
    else schedule();
  }
  function syncClock() {
    const next = studioClock();
    clockLabel.textContent = next.label;
    clockLabel.dateTime = new Date().toISOString();
    if (next.night !== clock.night) {
      // A hidden tab may have missed the clock change by hours.
      routine.select(next.night ? "bedtime" : "wake", paused || !visible || document.hidden);
    }
    onBedtime(routine.inBedroom);
    clock = next;
    schedule();
  }
  let tick = 0;
  function minute() {
    syncClock();
    tick = window.setTimeout(minute, 60000 - Date.now() % 60000 + 5);
  }
  function point(event: PointerEvent) {
    if (paused || !visible || routine.inBedroom) return;
    const bounds = canvas.getBoundingClientRect();
    const unit = bounds.width / 8.6;
    const limit = (x: number) => Math.max(-1, Math.min(1, x));
    mouseX = limit((event.clientX - bounds.left - bounds.width / 2) / (unit * 2.75));
    mouseY = limit((bounds.top + 2.5 * unit - event.clientY) / (unit * 2.65));
    schedule();
  }
  function reset() { mouseX = mouseY = 0; schedule(); }
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    previous = 0;
    if (visible) syncClock();
  });
  const size = new ResizeObserver(() => { model?.resize(); schedule(); });
  size.observe(canvas);
  viewport.observe(room);
  onPause(paused);
  minute();
  room.addEventListener("pointermove", point, { passive: true, signal });
  room.addEventListener("pointerdown", point, { passive: true, signal });
  room.addEventListener("pointerleave", reset, { signal });
  window.addEventListener("blur", reset, { signal });
  reduced.addEventListener("change", () => {
    if (reduced.matches) routine.select(routine.inBedroom ? "bedtime" : "wake", true);
    pause(reduced.matches);
  }, { signal });
  document.addEventListener("visibilitychange", () => { previous = 0; syncClock(); }, { signal });
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    lost = true;
    canvas.removeAttribute("data-live");
  }, { signal });
  canvas.addEventListener("webglcontextrestored", () => {
    lost = false;
    model?.resize();
    schedule();
  }, { signal });

  import("./model").then(async module => {
    if (signal.aborted) return;
    const scene = await module.createStudio(canvas, signal);
    if (signal.aborted) return scene.dispose();
    model = scene;
  }).catch(() => {
    // The static renders below the canvas are also usable without WebGL.
    if (!signal.aborted) canvas.removeAttribute("data-live");
  }).finally(() => {
    loading = false;
    previous = 0;
    schedule();
  });

  return { select, pause, dispose() {
    abort.abort();
    clearTimeout(tick);
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    viewport.disconnect();
    size.disconnect();
    model?.dispose();
  } };
}
