import assert from "node:assert/strict";
import test from "node:test";
import { raceObstacles, rivalPlans, racePlace } from "./race.ts";

test("obstacles leave space and stay within the course", () => {
  const obstacles = raceObstacles(5, 1000);
  assert.ok(obstacles.length > 0);
  for (const obstacle of obstacles) {
    assert.ok(obstacle.z < 0 && obstacle.z > -1000);
    assert.ok(Math.abs(obstacle.lane) <= 38 / 4);
  }
  assert.deepEqual(obstacles, raceObstacles(5, 1000));
});

test("special races include a faster boss rival", () => {
  const special = rivalPlans(true);
  const boss = special.find((rival) => rival.boss);
  assert.ok(boss);
  assert.ok(boss.pace > Math.max(...special.filter((rival) => !rival.boss).map((rival) => rival.pace)));
  assert.equal(rivalPlans(false).some((rival) => rival.boss), false);
});

test("race position counts finishers", () => {
  assert.equal(racePlace(0), 1);
  assert.equal(racePlace(3), 4);
});


test("wider race grounds spread opponents and barriers across lanes", () => {
  assert.ok(Math.abs(rivalPlans(false, 42)[0].lane) > Math.abs(rivalPlans(false, 34)[0].lane));
  assert.ok(Math.abs(raceObstacles(1, 800, 42)[0].lane) > Math.abs(raceObstacles(1, 800, 34)[0].lane));
});
