export type RaceObstacle = { z: number; lane: number };
export type RivalPlan = { lane: number; pace: number; boss: boolean; startZ: number };

export function raceObstacles(level: number, length: number, width = 38): RaceObstacle[] {
  const result: RaceObstacle[] = [];
  for (let distance = 130, i = 0; distance < length - 70; distance += 95, i++) {
    const side = (i + level) % 2 ? -1 : 1;
    result.push({ z: -distance, lane: side * width * (0.15 + ((level + i) % 3) * 0.045) });
  }
  return result;
}

export function rivalPlans(special: boolean, width = 38): RivalPlan[] {
  return special
    ? [{ lane: -width * 0.24, pace: 0.73, boss: false, startZ: 36 }, { lane: width * 0.24, pace: 0.79, boss: false, startZ: 44 }, { lane: 0, pace: 0.94, boss: true, startZ: 28 }]
    : [{ lane: -width * 0.24, pace: 0.69, boss: false, startZ: 36 }, { lane: width * 0.24, pace: 0.76, boss: false, startZ: 44 }, { lane: 0, pace: 0.81, boss: false, startZ: 28 }];
}

export function racePlace(rivalsFinished: number): number {
  return 1 + Math.max(0, Math.min(3, rivalsFinished));
}
