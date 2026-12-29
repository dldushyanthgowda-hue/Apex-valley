import test from "node:test";
import assert from "node:assert/strict";
import { Circuit } from "./circuit.ts";

test("career circuits close and have distinct layouts", () => {
  const samples: string[] = [];
  for (let seed=1;seed<=5;seed++) {
    const track = new Circuit(seed, 900, 38);
    const start = track.frame(0), end = track.frame(900);
    assert.ok(Math.hypot(start.x-end.x,start.z-end.z) < 0.001);
    const before = track.frame(899.99), after = track.frame(0.01);
    assert.ok(Math.hypot(before.x-after.x,before.z-after.z) < 0.1);
    const mid = track.frame(450);
    samples.push([mid.x.toFixed(1),mid.z.toFixed(1)].join(","));
    track.dispose();
  }
  assert.equal(new Set(samples).size, 5);
});
