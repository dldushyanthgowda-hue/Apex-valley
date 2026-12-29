import test from "node:test";
import assert from "node:assert/strict";
import { firstWinReward, STOCK, tunedCar } from "./mods.ts";
import { CAR_CATALOG } from "./catalog.ts";

test("career rewards are only granted on the first win", () => {
  assert.equal(firstWinReward(5, 900, true, [], ["starter"]), null);
  assert.equal(firstWinReward(5, 900, false, [], ["starter"])?.modId, "race-tires");
  assert.equal(firstWinReward(10, 900, false, [], ["starter"])?.carId, "sprint");
  assert.equal(firstWinReward(10, 900, false, [], CAR_CATALOG.map(c=>c.id))?.cash, 2400);
  assert.equal(firstWinReward(1, 500, false, [], ["starter"])?.cash, 500);
});
test("equipped parts improve driving stats without changing paint", () => {
  const car = CAR_CATALOG[0];
  const tuned = tunedCar(car, {...STOCK, tires:"race-tires", engine:"race-engine", skin:"tiger-skin"});
  assert.ok(tuned.grip > car.grip && tuned.acceleration > car.acceleration && tuned.maxSpeed > car.maxSpeed);
  assert.equal(tuned.color, car.color);
});
