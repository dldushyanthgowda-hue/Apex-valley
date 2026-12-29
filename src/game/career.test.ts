import assert from "node:assert/strict";
import test from "node:test";
import { CAREER_LEVELS, betterRecord, gradeCareer, prizeBox } from "./career.ts";

test("career routes have increasing requirements and valid targets", () => {
  assert.equal(CAREER_LEVELS.length, 10);
  for (const [index, level] of CAREER_LEVELS.entries()) {
    assert.equal(level.id, index + 1);
    assert.ok(level.gates >= 3);
    assert.ok(level.targetSeconds > 0);
    if (index) assert.ok(level.targetSeconds >= CAREER_LEVELS[index - 1].targetSeconds);
  }
});

test("medals account for time and collisions", () => {
  assert.equal(gradeCareer(20, 0, 20), "gold");
  assert.equal(gradeCareer(20, 1, 20), "silver");
  assert.equal(gradeCareer(32, 2, 20), "silver");
  assert.equal(gradeCareer(33, 0, 20), "bronze");
  assert.equal(gradeCareer(20, 3, 20), "bronze");
});

test("prize boxes award a car only once and bronze earns no box", () => {
  const level = CAREER_LEVELS[1];
  assert.deepEqual(prizeBox("gold", level, []), { cash: 600, carId: "sprint" });
  assert.deepEqual(prizeBox("gold", level, ["sprint"]), { cash: 600 });
  assert.deepEqual(prizeBox("silver", level, []), { cash: 250 });
  assert.equal(prizeBox("bronze", level, []), null);
});

test("records retain the best medal and fastest time within a medal", () => {
  const gold = { medal: "gold" as const, seconds: 20 };
  assert.equal(betterRecord(gold, { medal: "silver", seconds: 18 }), gold);
  assert.deepEqual(betterRecord(gold, { medal: "gold", seconds: 19 }), { medal: "gold", seconds: 19 });
});
