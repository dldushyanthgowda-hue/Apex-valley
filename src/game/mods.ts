import type { CarDef } from "./catalog";

export const MODS = [
  { id: "street-tires", slot: "tires", name: "Street tires", detail: "Balanced grip" },
  { id: "sport-tires", slot: "tires", name: "Sport tires", detail: "+12% grip" },
  { id: "race-tires", slot: "tires", name: "Race tires", detail: "+22% grip" },
  { id: "stock-engine", slot: "engine", name: "Stock engine", detail: "Standard power" },
  { id: "sport-engine", slot: "engine", name: "Sport engine", detail: "+10% acceleration" },
  { id: "race-engine", slot: "engine", name: "Race engine", detail: "+18% acceleration, +5% speed" },
  { id: "stock-suspension", slot: "suspension", name: "Stock suspension", detail: "Standard handling" },
  { id: "sport-suspension", slot: "suspension", name: "Sport suspension", detail: "+10% handling" },
  { id: "stock-skin", slot: "skin", name: "Original finish", detail: "Original body design" },
  { id: "tiger-skin", slot: "skin", name: "Tiger stripes", detail: "Angular stripe design" },
  { id: "circuit-skin", slot: "skin", name: "Circuit lines", detail: "Racing stripe design" },
] as const;
export type ModId = typeof MODS[number]["id"];
export type ModSlot = typeof MODS[number]["slot"];
export type Loadout = Record<ModSlot, ModId>;
export const STOCK: Loadout = { tires:"street-tires", engine:"stock-engine", suspension:"stock-suspension", skin:"stock-skin" };
export const MOD_SLOTS: ModSlot[] = ["tires","engine","suspension","skin"];
export function tunedCar(car: CarDef, load: Loadout): CarDef {
  return { ...car,
    grip: car.grip * (load.tires === "race-tires" ? 1.22 : load.tires === "sport-tires" ? 1.12 : 1),
    acceleration: car.acceleration * (load.engine === "race-engine" ? 1.18 : load.engine === "sport-engine" ? 1.1 : 1),
    maxSpeed: car.maxSpeed * (load.engine === "race-engine" ? 1.05 : 1),
    handling: car.handling * (load.suspension === "sport-suspension" ? 1.1 : 1),
  };
}
export function levelPrize(level: number): ModId | null {
  if (level % 10 === 0) return null;
  if (level % 5 === 0) return (["race-tires","race-engine","tiger-skin","circuit-skin"] as const)[Math.floor(level/10)%4];
  const pool = ["sport-tires","sport-engine","sport-suspension","tiger-skin","circuit-skin"] as const;
  return level % 2 === 0 ? pool[(Math.floor(level/2)-1)%pool.length] : null;
}
export function giftCar(level: number, owned: string[]): string | undefined {
  if (level % 10 !== 0) return;
  const cars = ["sprint","trail","volt","ember","phantom"];
  const start = Math.floor(level/10)-1;
  return Array.from({length:cars.length},(_,i)=>cars[(start+i)%cars.length]).find(id=>!owned.includes(id));
}

export function firstWinReward(level: number, cash: number, rewarded: boolean, ownedMods: ModId[], ownedCars: string[]) {
  if (rewarded) return null;
  let modId = levelPrize(level);
  if (modId && ownedMods.includes(modId)) modId = null;
  if (level % 5 === 0 && level % 10 !== 0 && !modId) {
    modId = (["race-tires","race-engine","tiger-skin","circuit-skin"] as const).find(id=>!ownedMods.includes(id)) ?? null;
  }
  const carId = giftCar(level, ownedCars);
  return { cash: cash + (level % 10 === 0 && !carId ? 1500 : 0),
    ...(modId ? {modId} : {}), ...(carId ? {carId} : {}) };
}
