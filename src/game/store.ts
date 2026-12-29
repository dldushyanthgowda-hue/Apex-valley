import { create } from "zustand";
import type { GameMode, SaveData } from "./save";
import type { ActionId } from "./input";
import { STOCK, type ModId } from "./mods";
import type { CareerResult } from "./career";

export type Phase = "garage" | "playing" | "paused" | "finished" | "career" | "victory";

export type HudState = {
  speed: number;
  gear: number;
  nitro: number;
  drifting: boolean;
  boosting: boolean;
  onFoot: boolean;
  nearCar: boolean;
  prompt: string;
  mission: string;
  carName: string;
  onRoad: boolean;
  camera: "chase" | "hood" | "far";
  gateDistance: number;
  gateBearing: number;
  trialGates: number;
  trialSeconds: number;
  driftScore: number;
  careerGates: number;
  careerSeconds: number;
  careerTarget: number;
  racePlace: number;
  raceDistance: number;
  raceLength: number;
  damage: number;
  impact: string;
  rivalName: string;
  specialRace: boolean;
  raceCountdown: number;
  rivalDamage: number;
};

export type GameStore = {
  phase: Phase;
  mode: GameMode;
  ready: boolean;
  selectedLevel: number;
  careerResult: CareerResult | null;
  setSelectedLevel: (level: number) => void;
  setCareerResult: (result: CareerResult | null) => void;
  save: SaveData;
  hud: HudState;
  notice: string;
  setReady: (ready: boolean) => void;
  setPhase: (phase: Phase) => void;
  setMode: (mode: GameMode) => void;
  setSave: (save: SaveData) => void;
  setHud: (hud: Partial<HudState>) => void;
  setNotice: (notice: string) => void;
};

const idleHud: HudState = {
  speed: 0,
  gear: 1,
  nitro: 1,
  drifting: false,
  boosting: false,
  onFoot: false,
  nearCar: true,
  prompt: "",
  mission: "Select a car and start a drive.",
  carName: "Sunset GT",
  onRoad: true,
  camera: "chase",
  gateDistance: 0,
  gateBearing: 0,
  trialGates: 0,
  trialSeconds: 0,
  driftScore: 0,
  careerGates: 0,
  careerSeconds: 0,
  careerTarget: 0,
  racePlace: 1,
  raceDistance: 0,
  raceLength: 0,
  damage: 0,
  impact: "",
  rivalName: "",
  specialRace: false,
  raceCountdown: 0,
  rivalDamage: 0,
};

export const useGameStore = create<GameStore>((set) => ({
  phase: "garage",
  mode: "career",
  ready: false,
  selectedLevel: 1,
  careerResult: null,
  setSelectedLevel: (selectedLevel) => set({ selectedLevel }),
  setCareerResult: (careerResult) => set({ careerResult }),
  save: {
    version: 2,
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
  },
  hud: idleHud,
  notice: "",
  setReady: (ready) => set({ ready }),
  setPhase: (phase) => set({ phase }),
  setMode: (mode) => set({ mode }),
  setSave: (save) => set({ save }),
  setHud: (hud) => set((state) => ({ hud: { ...state.hud, ...hud } })),
  setNotice: (notice) => set({ notice }),
}));

export const gameApi = {
  startDrive: () => {},
  pause: () => {},
  resume: () => {},
  openGarage: () => {},
  openCareer: () => {},
  selectLevel: (_level: number) => {},
  selectCar: (_id: string) => {},
  buyCar: (_id: string) => {},
  previewCar: (_id: string) => {},
  equipMod: (_id: ModId) => {},
  setMode: (_mode: GameMode) => {},
  touch: (_id: ActionId, _down: boolean, _pointerId: number) => {},
  cycleCamera: () => {},
  rescue: () => {},
  setSetting: (_key: "master" | "sfx" | "shake", _value: number | boolean) => {},
  toggleVehicle: () => {},
  drawMinimap: (_ctx: CanvasRenderingContext2D, _w: number, _h: number) => {},
};
