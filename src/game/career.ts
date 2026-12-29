import type { ModId } from "./mods";
export type Medal = "gold" | "silver" | "bronze";
export type CareerRecord = { medal: Medal; seconds: number };
export type CareerLevel = {
  id: number;
  session: number;
  round: number;
  name: string;
  sessionName: string;
  length: number;
  targetSeconds: number;
  reward: number;
  special: boolean;
  rival: string;
  carPrize?: string;
};
export type CareerResult = {
  level: number;
  medal: Medal;
  seconds: number;
  collisions: number;
  driftScore: number;
  reward: number;
  box: { cash: number; carId?: string; modId?: ModId } | null;
  alreadyRewarded?: boolean;
  place: number;
  damage: number;
  won: boolean;
};

export const SESSION_COUNT = 100;
export const LEVELS_PER_SESSION = 10;
const regions = ["Pine Valley", "Red Canyon", "Lake District", "Highlands", "Coastal Road", "Dust Basin", "Summit Range", "Wind Farm", "Twilight Pass", "Apex Ridge"];
const tours = ["Tour", "Challenge", "Series", "Cup", "Circuit", "Run", "League", "Sprint", "Rally", "Finals"];
const routes = ["First Light", "Switchback", "Long Bend", "River Run", "Rival Duel", "Ridge Dash", "Fast Lane", "Overlook", "Final Turn", "Championship"];
const rivals = ["Viper", "Falcon", "Comet", "Shadow", "Blaze", "Titan", "Phantom", "Storm", "Nova", "Apex"];
const carPrizes: Record<number, string> = { 10: "sprint", 20: "trail", 40: "volt", 70: "ember", 100: "phantom" };

export const CAREER_LEVELS: CareerLevel[] = Array.from({ length: SESSION_COUNT * LEVELS_PER_SESSION }, (_, index) => {
  const id = index + 1;
  const session = Math.floor(index / LEVELS_PER_SESSION) + 1;
  const round = index % LEVELS_PER_SESSION + 1;
  const region = regions[Math.floor((session - 1) / 10)];
  const sessionName = `${region} ${tours[(session - 1) % 10]}`;
  const length = 650 + (round - 1) * 65 + (session - 1) * 3;
  return {
    id, session, round, sessionName, length,
    name: `${routes[round - 1]} · ${session}`,
    targetSeconds: Math.round(length / 30 + 7),
    reward: 450 + session * 18 + round * 90,
    special: id % 5 === 0,
    rival: `${rivals[(session + Math.floor(round / 5) - 1) % rivals.length]} ${session}`,
    carPrize: carPrizes[session],
  };
});

export function gradeCareer(seconds: number, collisions: number, target: number): Medal {
  if (seconds <= target && collisions === 0) return "gold";
  if (seconds <= target * 1.6 && collisions <= 2) return "silver";
  return "bronze";
}

export function betterRecord(previous: CareerRecord | undefined, next: CareerRecord): CareerRecord {
  const rank = { bronze: 1, silver: 2, gold: 3 };
  if (!previous || rank[next.medal] > rank[previous.medal] ||
    (next.medal === previous.medal && next.seconds < previous.seconds)) return next;
  return previous;
}

export function prizeBox(medal: Medal, level: CareerLevel, ownedCars: string[]): CareerResult["box"] {
  if (medal === "bronze") return null;
  return {
    cash: medal === "gold" ? 600 : 250,
    ...(medal === "gold" && level.carPrize && !ownedCars.includes(level.carPrize)
      ? { carId: level.carPrize } : {}),
  };
}

export function impactDamage(damage: number, kind: "barrier" | "rival" | "boss"): number {
  return Math.min(100, damage + (kind === "boss" ? 18 : kind === "rival" ? 12 : 8));
}

export function damageSpeedFactor(damage: number): number {
  return 1 - Math.min(100, Math.max(0, damage)) * 0.0025;
}
