export type Action = "wave" | "code" | "read";
export type Activity = Action | "idle" | "bedtime" | "sleep" | "wake";

export const clamp = (n: number) => Math.max(0, Math.min(1, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function smooth(from: number, to: number, value: number) {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

const ist = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
export function studioClock(date = new Date()) {
  const [h, m] = ist.format(date).split(":").map(Number);
  const hour = h + m / 60;
  const night = hour >= 21 || hour < 7;
  return {
    night, hour,
    label: `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"} IST`,
    daylight: smooth(6.5, 8.5, hour) * smooth(18.5, 16, hour),
    darkness: night ? 1 : Math.max(smooth(18.4, 21, hour), smooth(8, 6.5, hour)),
  };
}

const duration = { wave: 3.35, code: 5.85, read: 7.5 };
const glassesDuration = 2.15;
const bedDuration = glassesDuration + 9.4;
const automatic: Action[] = ["wave", "code", "read"];

export type Pose = {
  time: number;
  wave: number;
  code: number;
  reach: number;
  lift: number;
  open: number;
  glasses: number;
  bed: number;
  returning: boolean;
  lookX: number;
  lookY: number;
  blink: number;
};

// A visitor's first action replaces the rest of the automatic queue.
// A book in hand must finish its return path before another action can start.
export function createRoutine(change: (activity: Activity) => void, night: boolean, still: boolean) {
  let queue = night || still ? [] : [...automatic];
  let activity: Activity = "idle";
  let action: Action | undefined;
  let elapsed = 0;
  let time = 0;
  let bed = night ? bedDuration : 0;
  let toBed = night;
  let interrupted = false;
  let nextBlink = 2.1;
  let blinkStart = -1;
  let lookX = 0, lookY = 0;

  function notify(value: Activity) {
    if (activity !== value) {
      activity = value;
      change(value);
    }
  }

  function next() {
    elapsed = 0;
    interrupted = false;
    action = !bed && !toBed ? queue.shift() : undefined;
    if (toBed) notify(bed < bedDuration ? "bedtime" : "sleep");
    else notify(bed > 0 ? "wake" : action ?? "idle");
  }
  next();

  function select(request: Action | "bedtime" | "wake", instant = false) {
    toBed = request === "bedtime";
    queue = request === "bedtime" || request === "wake" ? [] : [request];
    if (instant) {
      bed = toBed ? bedDuration : 0;
      next();
      if (action) elapsed = duration[action] * .48;
      return;
    }
    if (!action) return next();
    if (request === action && !interrupted) {
      queue = [];
      return;
    }
    // Finish the current gesture through its release, even on a rapid click.
    interrupted = true;
    elapsed = Math.max(elapsed, duration[action] - elapsed, duration[action] * .55);
  }

  function advance(dt: number, pointerX: number, pointerY: number): Pose {
    time += dt;
    if (action) {
      elapsed += dt * (interrupted ? 1.65 : 1);
      if (elapsed >= duration[action]) next();
    } else if (toBed && bed < bedDuration) {
      bed = Math.min(bedDuration, bed + dt);
      if (bed === bedDuration) next();
    } else if (!toBed && bed > 0) {
      bed = Math.max(0, bed - dt * 1.25);
      if (!bed) next();
    }
    const t = action ? Math.min(elapsed, duration[action] - elapsed) : 0;
    const reach = action === "read" ? smooth(.02, .88, t) : 0;
    const lift = action === "read" ? smooth(.88, 1.93, t) : 0;
    const open = action === "read" ? smooth(1.24, 2.08, t) : 0;
    const code = action === "code" ? smooth(0, 1.29, t) : 0;
    const wave = action === "wave" ? smooth(.04, .71, t) : 0;
    const focus = Math.max(reach, code, smooth(0, 1, bed));
    const blend = 1 - Math.exp(-dt * 6.2);
    lookX = mix(lookX, pointerX * (1 - .67 * focus), blend);
    lookY = mix(lookY, pointerY * (1 - .8 * focus), blend);
    if (time >= nextBlink) {
      blinkStart = time;
      nextBlink = time + 3.45 + .84 * Math.sin(time * 7);
    }
    const blink = smooth(0, .074, time - blinkStart) * smooth(.21, .074, time - blinkStart);
    return {
      time, wave, code, reach, lift, open, lookX, lookY, blink,
      glasses: clamp(bed / glassesDuration), bed: Math.max(0, bed - glassesDuration), returning: !toBed,
    };
  }
  return { advance, select, get inBedroom() { return toBed; } };
}
