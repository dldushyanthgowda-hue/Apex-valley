import { ALL_CARS, SEASON_CARS, type CarDef } from "./catalog.ts";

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
export type ModId = typeof MODS[number]["id"] | "stock-signature" | `signature-${string}`;
export type ModSlot = typeof MODS[number]["slot"] | "signature";
export type Loadout = Record<ModSlot, ModId>;
export const STOCK: Loadout = { signature: "stock-signature", tires:"street-tires", engine:"stock-engine", suspension:"stock-suspension", skin:"stock-skin" };
export const MOD_SLOTS: ModSlot[] = ["tires","engine","suspension","skin","signature"];
export const SIGNATURES = ALL_CARS.map((car)=>({
  id: `signature-${car.id}` as ModId, slot: "signature" as const, carId: car.id,
  name: `${car.name} ${car.body==="truck"?"Off-road kit":car.body==="cyber"?"Power module":"Sport kit"}`,
  detail: car.body==="truck"?"+15% grip":car.body==="cyber"?"+12% acceleration":"+5% speed",
}));
export const ALL_MODS = [...MODS, {id:"stock-signature" as ModId, slot:"signature" as const, name:"Standard setup",detail:"Original performance"}, ...SIGNATURES];
export function modsForCar(id: string) { return ALL_MODS.filter(m=>!("carId" in m) || m.carId===id); }
export function tunedCar(car: CarDef, load: Loadout): CarDef {
  const signature = load.signature === `signature-${car.id}`;
  return { ...car,
    grip: car.grip * (signature && car.body==="truck" ? 1.15 : 1) * (load.tires === "race-tires" ? 1.22 : load.tires === "sport-tires" ? 1.12 : 1),
    acceleration: car.acceleration * (signature && car.body==="cyber" ? 1.12 : 1) * (load.engine === "race-engine" ? 1.18 : load.engine === "sport-engine" ? 1.1 : 1),
    maxSpeed: car.maxSpeed * (signature && car.body!=="truck" && car.body!=="cyber" ? 1.05 : 1) * (load.engine === "race-engine" ? 1.05 : 1),
    handling: car.handling * (load.suspension === "sport-suspension" ? 1.1 : 1),
  };
}
export function levelPrize(level: number): ModId | null {
  if (level % 10 === 0) return null;
  if (level % 5 === 0) return (["race-tires","race-engine","tiger-skin","circuit-skin"] as const)[Math.floor(level/10)%4];
  const pool = ["sport-tires","sport-engine","sport-suspension","tiger-skin","circuit-skin"] as const;
  return level % 2 === 0 ? pool[(Math.floor(level/2)-1)%pool.length] : null;
}
export function seasonGift(level: number, records: Record<number, unknown>, owned: string[]): string | undefined {
  const season = Math.ceil(level/10);
  if (season < 1 || season > SEASON_CARS.length) return;
  const start=(season-1)*10+1;
  for(let id=start;id<start+10;id++) if(id!==level && !records[id]) return;
  const id=SEASON_CARS[season-1].id;
  return owned.includes(id) ? undefined : id;
}

export function firstWinReward(level: number, cash: number, rewarded: boolean, ownedMods: ModId[], _ownedCars: string[]) {
  if (rewarded) return null;
  let modId = levelPrize(level);
  if (modId && ownedMods.includes(modId)) modId = null;
  if (level % 5 === 0 && level % 10 !== 0 && !modId) {
    modId = (["race-tires","race-engine","tiger-skin","circuit-skin"] as const).find(id=>!ownedMods.includes(id)) ?? null;
  }
  return { cash, ...(modId ? {modId} : {}) };
}
