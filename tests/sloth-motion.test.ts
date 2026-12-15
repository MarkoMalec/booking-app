import assert from "node:assert/strict";
import test from "node:test";
import {
  advanceGaze,
  angleDelta,
  createBlink,
  gazePair,
} from "../src/lib/sloth-motion.js";

const degrees = Math.PI / 180;
void test("poses wrap smoothly over twelve o'clock in both directions", () => {
  const { first, second, fraction } = gazePair(-3 * degrees);
  assert.equal(first, 59);
  assert.equal(second, 0);
  assert.ok(Math.abs(fraction - 0.5) < 1e-10);
  assert.ok(Math.abs(angleDelta(359 * degrees, degrees) - 2 * degrees) < 1e-10);
  assert.ok(Math.abs(angleDelta(degrees, 359 * degrees) + 2 * degrees) < 1e-10);
  for (const [i, angle] of [0, 90, 180, 270, 360].entries()) {
    const pair = gazePair(angle * degrees);
    assert.ok(Math.abs(pair.first + pair.fraction - ((i * 15) % 60)) < 1e-10);
  }
});

void test("a half-turn settles without overshooting at 30, 60 and 120 Hz", () => {
  for (const hz of [30, 60, 120]) {
    let pose = { angle: 0, velocity: 0, settled: false };
    for (let frame = 1; frame <= hz / 2; frame++) {
      const previous = pose.angle;
      pose = advanceGaze(pose.angle, pose.velocity, Math.PI, 1 / hz);
      assert.ok(pose.angle >= previous && pose.angle <= Math.PI);
      if (frame === hz / 10)
        assert.ok(
          Math.abs(pose.angle - Math.PI * (1 - 3.4 * Math.exp(-2.4))) < 1e-9,
        );
    }
    assert.ok(pose.settled);
    assert.equal(pose.velocity, 0);
    assert.equal(pose.angle, Math.PI);
  }
});

void test("reversing mid-turn reaches the last target and stops", () => {
  let pose = advanceGaze(0, 0, Math.PI / 2, 1 / 60);
  for (let frame = 0; frame < 6; frame++)
    pose = advanceGaze(pose.angle, pose.velocity, Math.PI / 2, 1 / 60);
  for (let frame = 0; frame < 40; frame++)
    pose = advanceGaze(pose.angle, pose.velocity, -Math.PI / 2, 1 / 60);
  assert.ok(pose.settled);
  assert.equal(pose.angle, -Math.PI / 2);
});

void test("a blink finishes even if the pointer stops, then waits before retriggering", () => {
  const blink = createBlink();
  assert.equal(blink(40 * degrees, 1000).active, false);
  assert.equal(blink(42 * degrees, 1010).active, true);
  assert.equal(blink(42 * degrees, 1100).amount, 1);
  assert.equal(blink(42 * degrees, 1234).amount, 0);
  assert.equal(blink(40 * degrees, 1300).active, false);
  assert.equal(blink(42 * degrees, 1900).active, true);
  assert.equal(blink(35 * degrees, 1980).amount, 1);
  assert.equal(blink(0, 2130).active, false);
});
void test("five complete blinks over one slow clockwise turn with no blink at the seam", () => {
  const blink = createBlink();
  let starts = 0,
    closures = 0,
    active = false,
    closed = false;
  for (let sample = 0; sample <= 960; sample++) {
    const next = blink(
      Math.min(360, sample * 0.4) * degrees,
      (sample * 1000) / 120,
    );
    if (!active && next.active) starts++;
    if (!closed && next.amount === 1) closures++;
    active = next.active;
    closed = next.amount === 1;
  }
  assert.equal(starts, 5);
  assert.equal(closures, 5);
  assert.equal(active, false);
});
