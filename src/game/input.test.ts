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

test("a key press is consumed for only one simulation step", () => {
  const input = new Input();
  input.keys.add("KeyC");
  input.edgeBuffer.push("KeyC");

  input.beginStep();
  assert.equal(input.consumed("KeyC"), true);

  input.beginStep();
  assert.equal(input.consumed("KeyC"), false);

  input.keys.delete("KeyC");
  input.beginStep();
  input.keys.add("KeyC");
  input.edgeBuffer.push("KeyC");
  input.beginStep();
  assert.equal(input.consumed("KeyC"), true);
});

test("a quick tap survives until the next simulation step", () => {
  const input = new Input();
  input.edgeBuffer.push("KeyE");
  input.beginStep();
  assert.equal(input.consumed("KeyE"), true);
  input.beginStep();
  assert.equal(input.consumed("KeyE"), false);
});

test("reverse and touch brake are separate controls", () => {
  const input = new Input();
  input.setTouch("reverse", true, 1);
  assert.equal(input.reverse, true);
  assert.equal(input.brake, 0);
  input.setTouch("reverse", false, 1);
  input.setTouch("brake", true, 2);
  assert.equal(input.touchBrake, true);
  assert.equal(input.reverse, false);
});
