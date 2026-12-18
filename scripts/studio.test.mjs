// Node 24 runs the TypeScript routine directly with node --test scripts/studio.test.mjs
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { createRoutine, studioClock } from "../app/components/studio/routine.ts";

function simulate({ night = false, reduced = false } = {}) {
  const changes = [];
  const routine = createRoutine(activity => changes.push(activity), night, reduced);

  // Advance in animation frames so the test sees each gesture and handoff.
  function run(seconds, x = 0, y = 0) {
    let pose = routine.advance(0, x, y);
    for (let i = 0; i < seconds * 60; i++) pose = routine.advance(1 / 60, x, y);
    return pose;
  }
  return { run, changes, routine };
}

test("the desk routine runs once, then only the gaze follows the pointer", () => {
  const { run, changes } = simulate();
  run(60);
  const turn = run(.1, 1, -1);
  assert.ok(turn.lookX > 0 && turn.lookX < 1);
  assert.ok(turn.lookY < 0 && turn.lookY > -1);
  const rest = run(60);
  assert.deepEqual(changes, ["wave", "code", "read", "idle"]);
  assert.equal(rest.wave + rest.code + rest.reach + rest.lift + rest.open + rest.bed, 0);
  assert.ok(Math.abs(rest.lookX) + Math.abs(rest.lookY) < .001);
});

test("a click replaces the queue, and each later choice plays just once", () => {
  const { run, changes, routine } = simulate();
  run(1);
  routine.select("read");
  run(30);
  assert.deepEqual(changes, ["wave", "read", "idle"]);
  routine.select("code");
  run(1);
  routine.select("code");
  run(60);
  assert.deepEqual(changes, ["wave", "read", "idle", "code", "idle"]);
});

test("an interrupted read closes and returns the book before starting to type", () => {
  const { run, changes, routine } = simulate();
  routine.select("read");
  assert.equal(run(3).open, 1);
  routine.select("code");
  assert.equal(run(0).open, 1);
  let closing = false, lowering = false;
  for (let i = 0; i < 300; i++) {
    const { open, lift, reach, code } = run(1 / 60);
    if (open > 0 && open < 1) closing = true;
    if (lift > 0 && lift < 1) lowering = true;
    if (code > 0) assert.equal(open + lift + reach, 0);
  }
  assert.ok(closing && lowering);
  assert.deepEqual(changes, ["wave", "read", "code"]);
});

test("the IST clock switches at 9 PM and 7 AM and stays asleep across midnight", () => {
  // Same boundaries expressed in UTC and offsets west and east of India.
  for (const [instant, label, night] of [
    ["2026-12-18T15:29:59Z", "8:59 PM IST", false],
    ["2026-12-18T07:30:00-08:00", "9:00 PM IST", true],
    ["2026-12-19T03:30:00+09:00", "12:00 AM IST", true],
    ["2026-12-19T01:29:59Z", "6:59 AM IST", true],
    ["2026-12-19T12:30:00+11:00", "7:00 AM IST", false],
    ["2026-12-19T12:00:00+05:30", "12:00 PM IST", false],
  ]) {
    const clock = studioClock(new Date(instant));
    assert.equal(clock.label, label, instant);
    assert.equal(clock.night, night, instant);
    if (night) assert.equal(clock.darkness, 1);
  }
});

test("bedtime and wake traverse the room once and leave the desk idle", () => {
  const { run, changes, routine } = simulate();
  run(30);
  routine.select("bedtime");
  const halfway = run(4).bed;
  const asleep = run(60).bed;
  assert.ok(halfway > 0 && halfway < asleep);
  assert.equal(routine.inBedroom, true);
  routine.select("wake");
  const returning = run(2).bed;
  assert.ok(returning > 0 && returning < asleep);
  assert.equal(run(60).bed, 0);
  assert.equal(routine.inBedroom, false);
  assert.deepEqual(changes, ["wave", "code", "read", "idle", "bedtime", "sleep", "wake", "idle"]);
});

test("a night visitor starts asleep and can request one desk action", () => {
  const { run, changes, routine } = simulate({ night: true });
  const asleep = run(0).bed;
  assert.ok(asleep > 0);
  assert.equal(run(60).bed, asleep);
  assert.deepEqual(changes, ["sleep"]);
  routine.select("wave");
  assert.equal(run(60).bed, 0);
  assert.deepEqual(changes, ["sleep", "wake", "wave", "idle"]);
});

test("reduced motion skips the routine and supports instant room changes", () => {
  const { run, changes, routine } = simulate({ reduced: true });
  assert.equal(run(60).bed, 0);
  assert.deepEqual(changes, []);
  routine.select("bedtime", true);
  assert.ok(run(0).bed > 0);
  routine.select("wake", true);
  assert.equal(run(0).bed, 0);
  assert.deepEqual(changes, ["sleep", "idle"]);
});
