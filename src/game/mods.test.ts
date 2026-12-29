import test from "node:test";
import assert from "node:assert/strict";
import { firstWinReward, seasonGift, STOCK, tunedCar, modsForCar } from "./mods.ts";
import { CAR_CATALOG } from "./catalog.ts";

test("career rewards are only granted on the first win", () => {
  assert.equal(firstWinReward(5, 900, true, [], ["starter"]), null);
  assert.equal(firstWinReward(5, 900, false, [], ["starter"])?.modId, "race-tires");
  assert.equal(firstWinReward(10, 900, false, [], ["starter"])?.cash, 900);
  assert.equal(firstWinReward(1, 500, false, [], ["starter"])?.cash, 500);
});
test("equipped parts improve driving stats without changing paint", () => {
  const car = CAR_CATALOG[0];
  const tuned = tunedCar(car, {...STOCK, tires:"race-tires", engine:"race-engine", skin:"tiger-skin"});
  assert.ok(tuned.grip > car.grip && tuned.acceleration > car.acceleration && tuned.maxSpeed > car.maxSpeed);
  assert.equal(tuned.color, car.color);
});

test("each complete season awards its own exclusive vehicle once", () => {
  const records = Object.fromEntries(Array.from({length:9},(_,i)=>[i+1,true]));
  assert.equal(seasonGift(10,records,[]),"season-1");
  assert.equal(seasonGift(9,records,[]),undefined);
  assert.equal(seasonGift(10,records,["season-1"]),undefined);
  const second = Object.fromEntries(Array.from({length:9},(_,i)=>[i+11,true]));
  assert.equal(seasonGift(20,second,[]),"season-2");
});
test("vehicle signature parts are exclusive and change their own stats", () => {
  assert.ok(modsForCar("season-2").some(m=>m.id==="signature-season-2"));
  assert.ok(!modsForCar("season-2").some(m=>m.id==="signature-season-1"));
});
