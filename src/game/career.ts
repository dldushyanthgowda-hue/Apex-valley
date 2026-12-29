export type Medal = "gold" | "silver" | "bronze";
export type CareerRecord = { medal: Medal; seconds: number };
export type CareerLevel = {
  id: number;
  name: string;
  gates: number;
  spacing: number;
  targetSeconds: number;
  reward: number;
  carPrize?: string;
};
export type CareerResult = {
  level: number;
  medal: Medal;
  seconds: number;
  collisions: number;
  driftScore: number;
  reward: number;
  box: { cash: number; carId?: string } | null;
};

const names = [
  "Valley Welcome", "Pine Run", "Ridge Circuit", "Lake Sprint", "Canyon Chase",
  "Windmill Run", "Summit Route", "Twilight Pass", "Highland Rush", "Apex Finale",
];
const carPrizes: Record<number, string> = { 2: "sprint", 4: "trail", 6: "volt", 8: "ember", 10: "phantom" };

export const CAREER_LEVELS: CareerLevel[] = names.map((name, index) => {
  const id = index + 1;
  const gates = 3 + Math.floor(index / 3);
  const spacing = 160 + index * 12;
  return {
    id, name, gates, spacing,
    targetSeconds: Math.round((280 + (gates - 1) * spacing) / 27 + 6),
    reward: 350 + id * 100,
    carPrize: carPrizes[id],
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
