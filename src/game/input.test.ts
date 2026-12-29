import assert from "node:assert/strict";
import test from "node:test";
import { Input } from "./input.ts";

test("touch gas and steering can be held simultaneously", () => {
  const input = new Input();
  input.setTouch("gas", true, 11);
  input.setTouch("left", true, 22);
  assert.equal(input.throttle, 1);
  assert.equal(input.steer, 1);

  input.setTouch("left", false, 22);
  assert.equal(input.throttle, 1);
  assert.equal(input.steer, 0);

  input.setTouch("gas", false, 11);
  assert.equal(input.throttle, 0);
});

test("releasing one pointer preserves another holding the same action", () => {
  const input = new Input();
  input.setTouch("gas", true, 11);
  input.setTouch("gas", true, 22);
  input.setTouch("gas", false, 11);
  assert.equal(input.throttle, 1);
  input.setTouch("gas", false, 22);
  assert.equal(input.throttle, 0);
});
