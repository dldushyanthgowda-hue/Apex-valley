import assert from "node:assert/strict";
import test from "node:test";
import { driftPoints, formatTime, TRIAL_FIRST_Z, TRIAL_GATES, TRIAL_SPACING } from "./progress.ts";

test("time formatting handles minute boundaries", () => {
  assert.equal(formatTime(0), "0:00.00");
  assert.equal(formatTime(59.99), "0:59.99");
  assert.equal(formatTime(61.25), "1:01.25");
  assert.equal(formatTime(-2), "0:00.00");
});

test("drift scoring requires speed and steering", () => {
  assert.equal(driftPoints(4, 1, 1), 0);
  assert.equal(driftPoints(20, 0, 1), 0);
  assert.equal(driftPoints(20, -1, 0.5), 30);
});

test("trial gates have distinct forward positions", () => {
  assert.equal(TRIAL_GATES, 5);
  assert.ok(TRIAL_FIRST_Z < 0);
  assert.ok(TRIAL_SPACING > 18);
});
