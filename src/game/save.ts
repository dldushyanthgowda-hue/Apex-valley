import { ALL_MODS, STOCK, MOD_SLOTS, type Loadout, type ModId } from "./mods";
import { ALL_CARS, SEASON_CARS } from "./catalog";
import { CAREER_LEVELS, type CareerRecord } from "./career";

export const SAVE_VERSION = 2;
const SAVE_KEY = "apex-valley-save-v2";
const BACKUP_KEY = "apex-valley-save-backup";

export type GameMode = "career" | "trial";

export type SaveData = {
  version: number;
  cash: number;
  level: number;
  ownedCars: string[];
  selectedCar: string;
  bestKmh: number;
  distance: number;
  bestTrialSeconds: number | null;
  careerRecords: Record<number, CareerRecord>;
  ownedMods: ModId[];
  loadout: Loadout;
  carLoadouts: Record<string, Loadout>;
  settings: {
    master: number;
    sfx: number;
    shake: boolean;
  };
};

const DEFAULT_SAVE: SaveData = {
  version: SAVE_VERSION,
  cash: 1600,
  level: 1,
  ownedCars: ["starter"],
  selectedCar: "starter",
  bestKmh: 0,
  distance: 0,
  bestTrialSeconds: null,
  careerRecords: {},
  ownedMods: [...Object.values(STOCK), "signature-starter"],
  loadout: { ...STOCK },
  carLoadouts: {},
  settings: { master: 0.8, sfx: 0.85, shake: true },
};

function migrate(raw: Record<string, unknown>): SaveData {
  const next: SaveData = {
    ...DEFAULT_SAVE,
    cash: Number.isFinite(raw.cash) ? Math.max(0, Number(raw.cash)) : DEFAULT_SAVE.cash,
    level: Number.isFinite(raw.level) ? Math.max(1, Number(raw.level)) : 1,
    ownedCars: Array.isArray(raw.ownedCars)
      ? (raw.ownedCars as string[]).filter((id) => ALL_CARS.some((car) => car.id === id))
      : ["starter"],
    selectedCar: typeof raw.selectedCar === "string" ? raw.selectedCar : "starter",
    bestKmh: Number.isFinite(raw.bestKmh) ? Number(raw.bestKmh) : 0,
    distance: Number.isFinite(raw.distance) ? Number(raw.distance) : 0,
    careerRecords: {},
    ownedMods: [...Object.values(STOCK)],
    loadout: { ...STOCK },
    carLoadouts: {},
    bestTrialSeconds: typeof raw.bestTrialSeconds === "number" && Number.isFinite(raw.bestTrialSeconds) && raw.bestTrialSeconds > 0 ? raw.bestTrialSeconds : null,
    settings: {
      master:
        typeof raw.settings === "object" && raw.settings && Number.isFinite((raw.settings as SaveData["settings"]).master)
          ? (raw.settings as SaveData["settings"]).master
          : DEFAULT_SAVE.settings.master,
      sfx:
        typeof raw.settings === "object" && raw.settings && Number.isFinite((raw.settings as SaveData["settings"]).sfx)
          ? (raw.settings as SaveData["settings"]).sfx
          : DEFAULT_SAVE.settings.sfx,
      shake:
        typeof raw.settings === "object" && raw.settings
          ? Boolean((raw.settings as SaveData["settings"]).shake)
          : true,
    },
    version: SAVE_VERSION,
  };

  if (Array.isArray(raw.ownedMods)) {
    next.ownedMods = [...new Set([...Object.values(STOCK), ...raw.ownedMods.filter((id): id is ModId => ALL_MODS.some(m=>m.id===id))])];
  }
  if (raw.loadout && typeof raw.loadout === "object") {
    const saved = raw.loadout as Loadout;
    for (const slot of MOD_SLOTS) {
      if (next.ownedMods.includes(saved[slot]) && ALL_MODS.some(m=>m.id===saved[slot] && m.slot===slot)) next.loadout[slot] = saved[slot];
    }
  }
  next.level = Math.min(CAREER_LEVELS.length, Math.floor(next.level));
  if (raw.careerRecords && typeof raw.careerRecords === "object") {
    for (const level of CAREER_LEVELS) {
      const record = (raw.careerRecords as Record<string, Partial<CareerRecord>>)[String(level.id)];
      if (record && ["gold", "silver", "bronze"].includes(record.medal ?? "") &&
        typeof record.seconds === "number" && Number.isFinite(record.seconds) && record.seconds > 0) {
        next.careerRecords[level.id] = record as CareerRecord;
      }
    }
  }
  // Only consecutive recorded wins unlock the next level.
  let verifiedLevel = 1;
  while (verifiedLevel < CAREER_LEVELS.length && next.careerRecords[verifiedLevel]) verifiedLevel++;
  next.level = Math.min(next.level, verifiedLevel);
  // Grant gifts for seasons completed in an earlier save version.
  for (let season=0; season<SEASON_CARS.length; season++) {
    const complete = Array.from({length:10},(_,i)=>season*10+i+1).every(id=>Boolean(next.careerRecords[id]));
    const id = SEASON_CARS[season].id;
    if (complete && !next.ownedCars.includes(id)) next.ownedCars.push(id);
  }
  for (const id of next.ownedCars) {
    const signature = `signature-${id}` as ModId;
    if (!next.ownedMods.includes(signature)) next.ownedMods.push(signature);
    const rawSetup = raw.carLoadouts && typeof raw.carLoadouts==="object"
      ? (raw.carLoadouts as Record<string, Partial<Loadout>>)[id] : undefined;
    const source = rawSetup ?? (id===next.selectedCar ? next.loadout : {});
    const setup = {...STOCK};
    for (const slot of MOD_SLOTS) {
      const modId = source[slot];
      if (modId && next.ownedMods.includes(modId) &&
        ALL_MODS.some(m=>m.id===modId && m.slot===slot && (!("carId" in m) || m.carId===id))) setup[slot]=modId;
    }
    next.carLoadouts[id]=setup;
  }
  next.loadout = {...(next.carLoadouts[next.selectedCar] ?? STOCK)};
  if (!next.ownedCars.includes("starter")) next.ownedCars.unshift("starter");
  if (!next.ownedCars.includes(next.selectedCar)) next.selectedCar = "starter";
  return next;
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY) ?? localStorage.getItem("cars13-v11-save");
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return migrate(parsed);
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function saveGame(data: SaveData): void {
  try {
    const prev = localStorage.getItem(SAVE_KEY);
    if (prev) localStorage.setItem(BACKUP_KEY, prev);
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...data, version: SAVE_VERSION }));
  } catch {
    // Private mode / quota — keep playing in memory.
  }
}
