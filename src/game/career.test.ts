import assert from "node:assert/strict";
import test from "node:test";
import { CAREER_LEVELS, betterRecord, gradeCareer, prizeBox, impactDamage, damageSpeedFactor, SESSION_COUNT, LEVELS_PER_SESSION } from "./career.ts";

test("career routes have increasing requirements and valid targets", () => {
  assert.equal(SESSION_COUNT, 100);
  assert.equal(LEVELS_PER_SESSION, 10);
  assert.equal(CAREER_LEVELS.length, 1000);
  for (const [index, level] of CAREER_LEVELS.entries()) {
    assert.equal(level.id, index + 1);
    assert.ok(level.length >= 650);
    assert.equal(level.session, Math.floor(index / 10) + 1);
    assert.equal(level.round, index % 10 + 1);
    assert.equal(level.special, level.id % 5 === 0);
    assert.ok(level.targetSeconds > 0);
    if (index && level.round > 1) assert.ok(level.targetSeconds >= CAREER_LEVELS[index - 1].targetSeconds);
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
  const level = CAREER_LEVELS[90];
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

test("impacts slow cars and damage is capped", () => {
  assert.equal(impactDamage(0, "barrier"), 8);
  assert.equal(impactDamage(0, "boss"), 18);
  assert.equal(impactDamage(96, "rival"), 100);
  assert.equal(damageSpeedFactor(0), 1);
  assert.equal(damageSpeedFactor(100), 0.75);
});
