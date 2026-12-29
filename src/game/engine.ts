import * as THREE from "three";
import { ALL_MODS, STOCK, firstWinReward, tunedCar, type ModId } from "./mods";
import { getCar, isSeasonCar, SEASON_CARS, type CarDef } from "./catalog";
import { Input } from "./input";
import { CAREER_LEVELS, betterRecord, gradeCareer, impactDamage, damageSpeedFactor } from "./career";
import { raceObstacles, rivalPlans, racePlace, type RivalPlan } from "./race";
import { RaceVenue } from "./race-venue";
import { Circuit } from "./circuit";
import { driftPoints, TRIAL_GATES, TRIAL_FIRST_Z, TRIAL_SPACING } from "./progress";
import { GameAudio } from "./audio";
import { loadSave, saveGame, type GameMode, type SaveData } from "./save";
import { gameApi, useGameStore } from "./store";
import { World, roadX, roadDir, secondaryX, pathDir, setCourseSeed, roadWidth } from "./world";
import { createCarMesh, createDriver, createTrafficCar, type BuiltCar } from "./vehicles";

const FIXED = 1 / 60;
const COLORS = [0xb94a3c, 0x2f5f8a, 0xc8ccd4, 0x3d6b45, 0x8a4a32, 0x5a6270, 0xd8c4a8];

type Traffic = {
  mesh: THREE.Group;
  z: number;
  speed: number;
  lane: number;
  path: "main" | "side";
};

type RaceRival = RivalPlan & { mesh: THREE.Group; z: number; speed: number; cooldown: number; finished: boolean; damage: number };
type RaceBarrier = { mesh: THREE.Group; z: number; lane: number; hit: boolean };

type Particle = {
  mesh: THREE.Mesh;
  life: number;
  max: number;
  vx: number;
  vy: number;
  vz: number;
  spark: boolean;
};

export class ApexGame {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(62, 1, 0.15, 9000);
  clock = new THREE.Clock();
  input = new Input();
  audio = new GameAudio();
  world: World;
  save: SaveData;
  built: BuiltCar;
  driver: THREE.Group;
  sun: THREE.DirectionalLight;
  fill: THREE.HemisphereLight;
  checkpoint: THREE.Group;
  checkpointRing: THREE.Mesh;
  traffic: Traffic[] = [];
  particles: Particle[] = [];
  particleGeo = new THREE.SphereGeometry(0.12, 6, 6);
  dustMat = new THREE.MeshBasicMaterial({ color: 0xc2b48a, transparent: true, opacity: 0.45 });
  sparkMat = new THREE.MeshBasicMaterial({ color: 0xe8ecf2, transparent: true, opacity: 0.85 });

  yaw = 0;
  speed = 0;
  vx = 0;
  vz = 0;
  steerVis = 0;
  nitro = 1;
  drifting = false;
  boosting = false;
  isDriving = true;
  gameStarted = false;
  mode: GameMode = "career";
  cameraMode: "chase" | "hood" | "far" = "chase";
  trauma = 0;
  noticeUntil = 0;
  hudAcc = 0;
  accumulator = 0;
  checkpointZ = -420;
  trialSeconds = 0;
  trialGates = 0;
  driftScore = 0;
  careerLevel = 1;
  careerGates = 0;
  careerSeconds = 0;
  careerCollisions = 0;
  raceRivals: RaceRival[] = [];
  raceBarriers: RaceBarrier[] = [];
  raceScenery = new THREE.Group();
  raceFinish = new THREE.Group();
  venue: RaceVenue | null = null;
  private circuit: Circuit | null = null;
  private circuitTransform = new THREE.Matrix4();
  victoryAt = 0;
  courseSeed = 0;
  damage = 0;
  impactText = "";
  impactUntil = 0;
  impactCooldown = 0;
  raceCountdown = 0;
  distance = 0;
  lookX = 0;
  lookY = 1.3;
  lookZ = 0;
  camX = 0;
  camY = 6;
  camZ = 12;
  disposed = false;
  unbindInput: () => void;
  private boundResize: () => void;
  private mobileResizeObserver: ResizeObserver | null = null;
  private boundHide: () => void;
  private rafStop: (() => void) | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.save = loadSave();
    this.audio.setVolumes(this.save.settings.master, this.save.settings.sfx);
    this.mode = useGameStore.getState().mode;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene.background = new THREE.Color(0x8fc9f2);
    this.scene.fog = new THREE.Fog(0x8fc9f2, 420, 4200);

    this.sun = new THREE.DirectionalLight(0xfff3d6, 1.55);
    this.sun.position.set(-180, 420, 160);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 1400;
    this.sun.shadow.camera.left = -90;
    this.sun.shadow.camera.right = 90;
    this.sun.shadow.camera.top = 90;
    this.sun.shadow.camera.bottom = -90;
    this.sun.shadow.bias = -0.00025;
    this.scene.add(this.sun);
    this.fill = new THREE.HemisphereLight(0xbfe7ff, 0x4d6a3c, 1.15);
    this.scene.add(this.fill);
    const rim = new THREE.DirectionalLight(0xcfe4ff, 0.35);
    rim.position.set(120, 80, -80);
    this.scene.add(rim);

    this.world = new World(this.scene);
    this.world.ensureAround(0);

    this.built = createCarMesh(this.car(), this.save.loadout.skin, this.save.loadout.signature);
    this.scene.add(this.built.group);
    this.driver = createDriver();
    this.driver.visible = false;
    this.scene.add(this.driver);

    this.checkpointRing = new THREE.Mesh(
      new THREE.TorusGeometry(5.1, 0.2, 10, 36),
      new THREE.MeshStandardMaterial({
        color: 0xe8eef6,
        emissive: 0xb9c6d6,
        emissiveIntensity: 1.15,
        roughness: 0.3,
      }),
    );
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.6, 0.08, 32),
      new THREE.MeshStandardMaterial({ color: 0xc8ccd4, emissive: 0x6e7682, emissiveIntensity: 0.35 }),
    );
    this.checkpoint = new THREE.Group();
    this.checkpointRing.position.y = 4.6;
    base.position.y = 0.04;
    this.checkpoint.add(this.checkpointRing, base);
    this.checkpoint.visible = false;
    this.scene.add(this.checkpoint);
    this.buildRaceFinish();
    this.scene.add(this.raceScenery);
    this.scene.add(this.raceFinish);

    this.yaw = roadDir(0);
    this.placeCarOnRoad(0);
    this.spawnTraffic();
    this.enterStudio();

    this.unbindInput = this.input.attach(window);
    this.boundResize = () => this.resize();
    this.boundHide = () => {
      if (document.hidden) {
        saveGame(this.save);
        if (useGameStore.getState().phase === "playing") this.pause();
      }
    };
    window.addEventListener("resize", this.boundResize);
    if (window.matchMedia("(pointer: coarse) and (hover: none)").matches && typeof ResizeObserver !== "undefined" && canvas.parentElement) {
      this.mobileResizeObserver = new ResizeObserver(this.boundResize);
      this.mobileResizeObserver.observe(canvas.parentElement);
    }
    document.addEventListener("visibilitychange", this.boundHide);
    this.resize();

    this.bindApi();
    this.pushSave();
    useGameStore.getState().setReady(true);
    useGameStore.getState().setHud({ carName: getCar(this.save.selectedCar).name });

    window.__controlsTest = {
      getYaw: () => this.yaw,
      getSpeed: () => this.speed,
      setSteer: (v) => this.input.setSteer(v),
      setKeys: (codes) => this.input.setKeys(codes),
    };

    this.renderer.setAnimationLoop(() => this.tick());
    this.rafStop = () => this.renderer.setAnimationLoop(null);
  }

  private bindApi(): void {
    gameApi.startDrive = () => this.startDrive();
    gameApi.pause = () => this.pause();
    gameApi.resume = () => this.resume();
    gameApi.openGarage = () => this.openGarage();
    gameApi.openCareer = () => this.openCareer();
    gameApi.selectLevel = (level) => this.selectLevel(level);
    gameApi.selectCar = (id) => this.selectCar(id);
    gameApi.buyCar = (id) => this.buyCar(id);
    gameApi.previewCar = (id) => this.replaceCar(tunedCar(getCar(id), this.save.carLoadouts[id] ?? STOCK), this.save.carLoadouts[id]?.skin ?? STOCK.skin, this.save.carLoadouts[id]?.signature ?? STOCK.signature);
    gameApi.equipMod = (id) => this.equipMod(id);
    gameApi.setMode = (mode) => this.setMode(mode);
    gameApi.touch = (id, down, pointerId) => this.input.setTouch(id, down, pointerId);
    gameApi.toggleVehicle = () => this.toggleVehicle();
    gameApi.cycleCamera = () => this.cycleCamera();
    gameApi.rescue = () => this.rescue();
    gameApi.setSetting = (key, value) => this.setSetting(key, value);
    gameApi.drawMinimap = (ctx, w, h) => this.drawMinimap(ctx, w, h);
  }

  private car(): CarDef {
    return tunedCar(getCar(this.save.selectedCar), this.save.loadout);
  }

  private pushSave(): void {
    useGameStore.getState().setSave({ ...this.save, ownedCars: [...this.save.ownedCars], ownedMods: [...this.save.ownedMods], loadout: {...this.save.loadout}, carLoadouts: structuredClone(this.save.carLoadouts) });
  }

  private announce(text: string, ms = 2800): void {
    useGameStore.getState().setNotice(text);
    useGameStore.getState().setHud({ prompt: text });
    this.noticeUntil = performance.now() + ms;
  }

  private persist(): void {
    saveGame(this.save);
    this.pushSave();
  }

  setMode(mode: GameMode): void {
    this.mode = mode;
    useGameStore.getState().setMode(mode);
  }

  private replaceCar(def: CarDef, skin = this.save.loadout.skin, signature = this.save.loadout.signature): void {
    const previous = this.built;
    const next = createCarMesh(def, skin, signature);
    next.group.position.copy(previous.group.position);
    next.group.rotation.copy(previous.group.rotation);
    this.scene.remove(previous.group);
    this.scene.add(next.group);
    this.built = next;
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    previous.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      geometries.add(mesh.geometry);
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(material);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) {
      const map = (material as THREE.MeshStandardMaterial).map;
      map?.dispose();
      material.dispose();
    }
  }

  equipMod(id: ModId): void {
    const mod = ALL_MODS.find(m=>m.id===id);
    if (!mod || !this.save.ownedMods.includes(id) || ("carId" in mod && mod.carId!==this.save.selectedCar)) return;
    this.save.loadout[mod.slot] = id;
    this.save.carLoadouts[this.save.selectedCar] = {...this.save.loadout};
    this.replaceCar(this.car());
    this.persist();
  }

  selectCar(id: string): void {
    if (!this.save.ownedCars.includes(id)) return;
    this.save.selectedCar = id;
    this.save.loadout = {...(this.save.carLoadouts[id] ?? STOCK)};
    this.replaceCar(this.car());
    this.persist();
    useGameStore.getState().setHud({ carName: this.car().name });
  }

  buyCar(id: string): void {
    if (isSeasonCar(id)) return;
    const def = getCar(id);
    if (def.id !== id || this.save.ownedCars.includes(id)) return;
    if (this.save.cash < def.price) {
      this.announce("Need $" + def.price.toLocaleString() + " for " + def.name + ".");
      return;
    }
    this.save.cash -= def.price;
    this.save.ownedCars.push(id);
    this.save.ownedMods.push(`signature-${id}`);
    this.save.carLoadouts[id] = {...STOCK};
    this.save.loadout = {...STOCK};
    this.save.selectedCar = id;
    this.save.loadout = {...(this.save.carLoadouts[id] ?? STOCK)};
    this.replaceCar(this.car());
    this.audio.unlock();
    this.audio.buy();
    this.persist();
    useGameStore.getState().setHud({ carName: def.name });
    this.announce(def.name + " is in the garage.");
  }

  setSetting(key: "master" | "sfx" | "shake", value: number | boolean): void {
    if (key === "shake") this.save.settings.shake = Boolean(value);
    else this.save.settings[key] = Number(value);
    this.audio.setVolumes(this.save.settings.master, this.save.settings.sfx);
    this.persist();
  }

  startDrive(): void {
    this.replaceCar(this.car());
    this.audio.unlock();
    this.gameStarted = true;
    this.isDriving = true;
    this.speed = 0;
    this.vx = 0;
    this.vz = 0;
    this.nitro = 1;
    this.trialSeconds = 0;
    this.trialGates = 0;
    this.driftScore = 0;
    this.careerGates = 0;
    this.careerSeconds = 0;
    this.careerCollisions = 0;
    this.careerLevel = useGameStore.getState().selectedLevel;
    this.damage = 0;
    this.impactText = "";
    this.impactUntil = 0;
    this.impactCooldown = 0;
    this.raceCountdown = this.mode === "career" ? 3 : 0;
    const seed = this.mode === "career" ? this.careerLevel : 0;
    if (seed !== this.courseSeed) {
      this.courseSeed = seed;
      setCourseSeed(seed);
      this.world.resetCourse();
    }
    this.clearRace();
    const theme = this.world.setTheme(this.mode === "career" ? CAREER_LEVELS[this.careerLevel - 1].session : 1);
    this.scene.background = new THREE.Color(theme);
    if (this.scene.fog instanceof THREE.Fog) this.scene.fog.color.setHex(theme);
    useGameStore.getState().setCareerResult(null);
    this.drifting = false;
    this.boosting = false;
    this.driver.visible = false;
    this.world.setStudioVisible(false);
    for (const npc of this.traffic) npc.mesh.visible = this.mode !== "career";
    this.placeCarOnRoad(0);
    this.yaw = roadDir(0);
    this.built.group.rotation.set(0, this.yaw, 0);
    const fx0 = -Math.sin(this.yaw);
    const fz0 = -Math.cos(this.yaw);
    const start = this.built.group.position;
    this.camX = start.x - fx0 * 11.5;
    this.camY = start.y + 5.1;
    this.camZ = start.z - fz0 * 11.5;
    this.lookX = start.x + fx0 * 10;
    this.lookY = 1.25;
    this.lookZ = start.z + fz0 * 10;
    this.camera.position.set(this.camX, this.camY, this.camZ);
    this.camera.lookAt(this.lookX, this.lookY, this.lookZ);
    this.checkpoint.visible = this.mode === "trial";
    if (this.mode === "trial") {
      this.placeCheckpoint(TRIAL_FIRST_Z);
      this.announce("Time trial · Clear all 5 gates as fast as you can.", 3800);
    } else if (this.mode === "career") {
      const level = CAREER_LEVELS[this.careerLevel - 1];
      this.setupRace();
      this.announce(level.special ? `Rival duel · Beat ${level.rival} to the finish!` : "Race to the finish. Avoid barriers and overtake rivals.", 3800);
    }
    useGameStore.getState().setPhase("playing");
    useGameStore.getState().setHud({
      onFoot: false,
      mission: this.mode === "trial" ? "Clear 5 gates" : this.mode === "career" ? "Race to the finish" : "Race to the finish",
      carName: this.car().name,
      trialSeconds: 0,
      trialGates: 0,
      driftScore: 0,
      careerGates: 0,
      careerSeconds: 0,
      careerTarget: CAREER_LEVELS[this.careerLevel - 1].targetSeconds,
      racePlace: 1, raceDistance: 0, raceLength: CAREER_LEVELS[this.careerLevel - 1].length,
      damage: 0, impact: "", rivalName: CAREER_LEVELS[this.careerLevel - 1].rival,
      specialRace: CAREER_LEVELS[this.careerLevel - 1].special,
    });
  }

  pause(): void {
    if (!this.gameStarted) return;
    useGameStore.getState().setPhase("paused");
  }

  resume(): void {
    if (!this.gameStarted) return;
    useGameStore.getState().setPhase("playing");
  }

  openCareer(): void {
    this.gameStarted = false;
    this.speed = 0;
    this.mode = "career";
    const store = useGameStore.getState();
    store.setMode("career");
    store.setSelectedLevel(Math.min(this.save.level, CAREER_LEVELS.length));
    this.enterStudio();
    store.setPhase("career");
    this.persist();
  }

  selectLevel(level: number): void {
    if (Number.isInteger(level) && level >= 1 && level <= this.save.level && level <= CAREER_LEVELS.length) {
      useGameStore.getState().setSelectedLevel(level);
    }
  }

  openGarage(): void {
    this.gameStarted = false;
    this.speed = 0;
    this.enterStudio();
    useGameStore.getState().setPhase("garage");
    this.persist();
  }

  rescue(): void {
    if (!this.isDriving || useGameStore.getState().phase !== "playing") return;
    const z = this.built.group.position.z;
    const nearest = this.world.nearestRoad(this.built.group.position.x, z);
    this.built.group.position.x = nearest.x;
    this.yaw = nearest.heading;
    this.speed = 0;
    this.vx = 0;
    this.vz = 0;
    this.announce("Rescued onto the road.");
  }

  cycleCamera(): void {
    this.cameraMode = this.cameraMode === "chase" ? "hood" : this.cameraMode === "hood" ? "far" : "chase";
    useGameStore.getState().setHud({ camera: this.cameraMode });
  }

  private enterStudio(): void {
    this.world.setStudioVisible(true);
    this.clearRace();
    this.replaceCar(this.car());
    this.built.group.position.set(0, 420, 0);
    this.built.group.rotation.set(0, 0.4, 0);
    this.driver.visible = false;
    this.checkpoint.visible = false;
    for (const npc of this.traffic) npc.mesh.visible = false;
    this.camera.position.set(9.5, 425.5, 12.5);
    this.camera.lookAt(this.displayWidth() > 600 ? -4 : 0, 421.6, 0);
    this.camX = this.camera.position.x;
    this.camY = this.camera.position.y;
    this.camZ = this.camera.position.z;
  }

  private placeCarOnRoad(z: number): void {
    this.built.group.position.set(roadX(z), 0, z);
  }

  private placeCheckpoint(z: number): void {
    this.checkpointZ = z;
    this.checkpoint.position.set(roadX(z), 0, z);
    this.checkpoint.rotation.y = roadDir(z);
  }

  private buildRaceFinish(): void {
    const light = new THREE.MeshStandardMaterial({ color: 0xf2f3f5, roughness: 0.7 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.8 });
    const post = new THREE.BoxGeometry(0.55, 7, 0.55);
    for (const x of [-9, 9]) {
      const mesh = new THREE.Mesh(post, dark);
      mesh.position.set(x, 3.5, 0);
      mesh.castShadow = true;
      this.raceFinish.add(mesh);
    }
    const tile = new THREE.BoxGeometry(1.5, 0.75, 0.5);
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 12; col++) {
        const mesh = new THREE.Mesh(tile, (row + col) % 2 ? light : dark);
        mesh.position.set(-8.25 + col * 1.5, 5.7 + row * 0.75, 0);
        this.raceFinish.add(mesh);
      }
    }
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(18, 0.03, 2), light);
    stripe.position.y = 0.18;
    this.raceFinish.add(stripe);
    this.raceFinish.visible = false;
  }

  private clearRace(): void {
    if (this.circuit) {
      this.scene.remove(this.circuit.group);
      this.circuit.dispose();
      this.circuit = null;
    }
    this.world.group.visible = true;
    if (this.venue) {
      this.scene.remove(this.venue.group);
      this.venue.dispose();
      this.venue = null;
    }
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.raceScenery.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      geometries.add(mesh.geometry);
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(material);
    });
    this.raceScenery.clear();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    this.raceRivals = [];
    this.raceBarriers = [];
    this.raceFinish.visible = false;
  }

  private setupRace(): void {
    const level = CAREER_LEVELS[this.careerLevel - 1];
    this.raceFinish.position.set(roadX(-level.length), 0, -level.length);
    this.raceFinish.rotation.y = roadDir(-level.length);
    this.raceFinish.visible = false;
    this.raceFinish.scale.x = roadWidth() / 18;
    this.circuit = new Circuit(level.id, level.length, roadWidth());
    this.scene.add(this.circuit.group);
    this.world.group.visible = false;
    this.venue = new RaceVenue(level.id, level.length, `SEASON ${level.session} · LEVEL ${level.round}`, this.circuit);
    this.scene.add(this.venue.group);
    const startLine = new THREE.Mesh(
      new THREE.BoxGeometry(roadWidth(), 0.025, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xe9edf2 }),
    );
    startLine.position.set(roadX(-5), 0.18, -5);
    startLine.rotation.y = roadDir(-5);
    this.raceScenery.add(startLine);
    const colors = [0x397db5, 0x4f9767, level.special ? 0xe4a339 : 0xc45040];
    for (const [i, plan] of rivalPlans(level.special, roadWidth()).entries()) {
      const mesh = createTrafficCar(colors[i], level.id * 3 + i);
      if (plan.boss) mesh.scale.setScalar(1.12);
      mesh.position.set(roadX(plan.startZ) + plan.lane, 0, plan.startZ);
      mesh.rotation.y = roadDir(plan.startZ);
      this.raceScenery.add(mesh);
      this.raceRivals.push({ ...plan, mesh, z: plan.startZ, speed: 0, cooldown: 0, finished: false, damage: 0 });
    }
    const orange = new THREE.MeshStandardMaterial({ color: 0xf07a32, roughness: 0.75 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf4e9d0, roughness: 0.7 });
    const bar = new THREE.BoxGeometry(2.6, 1.1, 1);
    const stripe = new THREE.BoxGeometry(0.5, 0.95, 1.04);
    for (const obstacle of raceObstacles(level.id, level.length, roadWidth())) {
      const mesh = new THREE.Group();
      const body = new THREE.Mesh(bar, orange);
      body.position.y = 0.55;
      body.castShadow = true;
      mesh.add(body);
      for (const x of [-0.85, 0, 0.85]) {
        const mark = new THREE.Mesh(stripe, white);
        mark.position.set(x, 0.55, 0);
        mark.rotation.z = -0.25;
        mesh.add(mark);
      }
      mesh.position.set(roadX(obstacle.z) + obstacle.lane, 0, obstacle.z);
      mesh.rotation.y = roadDir(obstacle.z);
      this.raceScenery.add(mesh);
      this.raceBarriers.push({ ...obstacle, mesh, hit: false });
    }
  }

  private raceImpact(kind: "barrier" | "rival" | "boss", x: number, z: number): void {
    this.damage = impactDamage(this.damage, kind);
    this.careerCollisions++;
    this.vx *= 0.68;
    this.vz *= 0.68;
    this.speed *= 0.68;
    this.trauma = Math.min(1, this.trauma + (kind === "boss" ? 0.75 : 0.45));
    this.impactText = kind === "barrier" ? "Barrier hit" : kind === "boss" ? "Rival contact" : "Car contact";
    this.impactUntil = performance.now() + 850;
    this.audio.bump();
    for (let i = 0; i < 10; i++) this.emit(x + (Math.random() - 0.5) * 2, 0.6 + Math.random(), z, true);
  }

  private stepRace(dt: number): void {
    const level = CAREER_LEVELS[this.careerLevel - 1];
    const player = this.built.group.position;
    for (const rival of this.raceRivals) {
      rival.cooldown = Math.max(0, rival.cooldown - dt);
      if (rival.finished) continue;
      const max = this.car().maxSpeed * rival.pace * damageSpeedFactor(rival.damage);
      rival.speed = Math.min(max, rival.speed + this.car().acceleration * 0.75 * dt);
      rival.z -= rival.speed * dt;
      if (rival.z <= -level.length) {
        rival.z = -level.length;
        rival.finished = true;
      }
      const baseX = roadX(rival.z);
      let targetX = baseX + rival.lane + Math.sin(rival.z * 0.018 + level.id) * 0.8;
      if (rival.boss && this.isDriving && Math.abs(rival.z - player.z) < 26) {
        targetX = THREE.MathUtils.clamp(player.x, baseX - roadWidth() / 2 + 3, baseX + roadWidth() / 2 - 3);
      }
      for (const barrier of this.raceBarriers) {
        if (!barrier.hit && Math.abs(barrier.z - rival.z) < 18 &&
          Math.abs(targetX - barrier.mesh.position.x) < 3.5) {
          targetX = roadX(rival.z) + (barrier.lane > 0 ? -roadWidth() / 4 : roadWidth() / 4);
        }
      }
      rival.mesh.position.x += (targetX - rival.mesh.position.x) * (1 - Math.exp(-2.4 * dt));
      rival.mesh.position.z = rival.z;
      rival.mesh.rotation.y = roadDir(rival.z);
      const dx = player.x - rival.mesh.position.x;
      const dz = player.z - rival.z;
      if (this.isDriving && rival.cooldown <= 0 && dx * dx + dz * dz < 20) {
        this.raceImpact(rival.boss ? "boss" : "rival", player.x, player.z);
        player.x += (dx >= 0 ? 1 : -1) * 1.4;
        rival.mesh.position.x -= (dx >= 0 ? 1 : -1) * 1.4;
        rival.damage = impactDamage(rival.damage, "rival");
        rival.speed *= 0.75;
        rival.cooldown = 1.5;
      }
    }
    if (!this.isDriving) return;
    for (const barrier of this.raceBarriers) {
      if (barrier.hit) continue;
      const dx = player.x - barrier.mesh.position.x;
      const dz = player.z - barrier.z;
      if (dx * dx + dz * dz < 13) {
        barrier.hit = true;
        barrier.mesh.visible = false;
        this.raceImpact("barrier", player.x, player.z);
      }
    }
    if (player.z <= -level.length && this.world.nearestRoad(player.x, player.z).offset < roadWidth() / 2 + 1) {
      this.finishRace(racePlace(this.raceRivals.filter((rival) => rival.finished).length));
    }
  }

  private spawnTraffic(): void {
    for (let i = 0; i < 10; i++) {
      const mesh = createTrafficCar(COLORS[i % COLORS.length], i * 17);
      const z = -180 - i * 220;
      const lane = i % 2 === 0 ? -3.2 : 3.2;
      mesh.position.set(roadX(z) + lane, 0, z);
      mesh.rotation.y = roadDir(z);
      this.scene.add(mesh);
      this.traffic.push({
        mesh,
        z,
        speed: 18 + (i % 5) * 3,
        lane,
        path: i % 4 === 0 ? "side" : "main",
      });
    }
  }

  private emit(x: number, y: number, z: number, spark: boolean): void {
    if (this.particles.length > 80) {
      const old = this.particles.shift();
      if (old) {
        this.scene.remove(old.mesh);
        (old.mesh.material as THREE.Material).dispose();
      }
    }
    const mesh = new THREE.Mesh(this.particleGeo, (spark ? this.sparkMat : this.dustMat).clone());
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      life: spark ? 0.35 : 0.7,
      max: spark ? 0.35 : 0.7,
      vx: (Math.random() - 0.5) * 3,
      vy: 1 + Math.random() * 2,
      vz: (Math.random() - 0.5) * 3,
      spark,
    });
  }

  private nearCar(): boolean {
    return this.driver.position.distanceTo(this.built.group.position) < 8;
  }

  private toggleVehicle(): void {
    if (!this.gameStarted || useGameStore.getState().phase !== "playing") return;
    if (this.isDriving) {
      this.speed = 0;
      this.vx = 0;
      this.vz = 0;
      this.isDriving = false;
      this.driver.visible = true;
      const right = Math.cos(this.yaw);
      const rz = -Math.sin(this.yaw);
      this.driver.position.set(
        this.built.group.position.x + right * 4.2,
        0,
        this.built.group.position.z + rz * 4.2,
      );
      this.driver.rotation.y = this.yaw;
      this.announce("On foot. Walk the valley. E to get back in.");
      this.audio.enter();
    } else if (this.nearCar()) {
      this.isDriving = true;
      this.driver.visible = false;
      this.announce("Back in the " + this.car().name + ".", 1800);
      this.audio.enter();
    } else {
      this.announce("Walk closer to the car.");
    }
  }

  private step(dt: number): void {
    const phase = useGameStore.getState().phase;
    if (phase === "garage" || phase === "career") {
      this.built.group.rotation.y += dt * 0.35;
      return;
    }
    if (phase === "paused") {
      if (this.input.consumed("KeyP") || this.input.consumed("Escape")) this.resume();
      return;
    }
    if (phase !== "playing") return;
    if (this.raceCountdown > 0) {
      this.raceCountdown = Math.max(0, this.raceCountdown - dt);
      if (this.raceCountdown === 0) this.announce("Go!", 1000);
      return;
    }

    if (this.input.consumed("KeyE") || this.input.consumed("Enter")) this.toggleVehicle();
    if (this.input.consumed("KeyC")) this.cycleCamera();
    if (this.input.consumed("KeyP") || this.input.consumed("Escape")) {
      this.pause();
      return;
    }
    if (this.input.consumed("KeyR")) this.rescue();

    if (this.isDriving) this.stepDrive(dt);
    else this.stepWalk(dt);

    if (this.mode === "career") this.stepRace(dt);
    else this.stepTraffic(dt);
    this.stepCollect();
    this.stepCareer();
    this.world.ensureAround(this.isDriving ? this.built.group.position.z : this.driver.position.z);
  }

  private stepDrive(dt: number): void {
    const car = this.car();
    const throttle = this.input.throttle;
    const brake = this.input.brake;
    const steer = this.input.steer;
    this.drifting = this.input.drift && Math.abs(this.speed) > 8;
    this.boosting = this.input.nitro && this.nitro > 0.05 && this.isDriving;

    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    let forward = this.vx * fx + this.vz * fz;
    let side = this.vx * rx + this.vz * rz;

    const pos = this.built.group.position;
    const nearest = this.world.nearestRoad(pos.x, pos.z);
    const onRoad = nearest.onRoad;
    const surface = onRoad ? 1 : 0.55;

    if (throttle > 0) forward += car.acceleration * throttle * surface * dt;
    if (this.boosting) {
      forward += car.nitroPower * dt;
      this.nitro = Math.max(0, this.nitro - dt * 0.28);
    }
    if (brake > 0) {
      if (forward > 0.8) forward -= 34 * brake * dt;
      else if (!this.input.touchBrake) forward -= car.acceleration * 0.45 * brake * dt;
      else forward = Math.max(0, forward);
    }
    if (this.input.reverse) {
      if (forward > 0) forward = Math.max(0, forward - 34 * dt);
      else forward -= car.acceleration * 0.45 * dt;
    }
    if (throttle <= 0 && brake <= 0 && !this.input.reverse) forward *= Math.exp(-1.6 * dt);
    if (this.drifting && Math.abs(steer) > 0.2) this.nitro = Math.min(1, this.nitro + dt * 0.22);

    const max = car.maxSpeed * (this.boosting ? 1.18 : 1) * surface
      * (this.mode === "career" ? damageSpeedFactor(this.damage) : 1);
    forward = Math.max(-max * 0.35, Math.min(max, forward));
    const grip = (this.drifting ? car.grip * 0.28 : car.grip) * (onRoad ? 1 : 0.55);
    side *= Math.exp(-grip * dt);

    this.vx = fx * forward + rx * side;
    this.vz = fz * forward + rz * side;
    this.speed = forward;

    const speedFactor = Math.min(1, Math.abs(forward) / 12);
    const reverse = forward >= 0 ? 1 : -1;
    const driftSteer = this.drifting ? 1.35 : 1;
    this.yaw += steer * car.handling * speedFactor * reverse * driftSteer * dt;
    this.steerVis += (steer - this.steerVis) * (1 - Math.exp(-12 * dt));

    pos.x += this.vx * dt;
    pos.z += this.vz * dt;
    if (Math.abs(pos.x) > 920) pos.x = THREE.MathUtils.clamp(pos.x, -920, 920);

    const assist = this.world.nearestRoad(pos.x, pos.z);
    if (assist.offset > roadWidth() * 0.85 && assist.offset < roadWidth() * 1.5) {
      this.vx *= Math.exp(-0.4 * dt);
      this.vz *= Math.exp(-0.4 * dt);
    }

    this.built.group.rotation.y = this.yaw;
    this.built.group.rotation.z = this.steerVis * 0.05;
    this.distance += Math.abs(this.speed) * dt;
    this.save.distance += Math.abs(this.speed) * dt * 0.001;

    const spin = this.speed * dt;
    for (const wheel of this.built.wheels) {
      wheel.children[0].rotation.x += spin;
    }
    for (const wheel of this.built.frontWheels) {
      wheel.rotation.y = -this.steerVis * 0.38;
    }

    if (this.drifting) this.driftScore += driftPoints(this.speed, steer, dt);
    if (this.drifting && Math.abs(this.speed) > 10) {
      this.emit(pos.x - rx * 1.6, 0.2, pos.z - rz * 1.6, true);
      this.nitro = Math.min(1, this.nitro + dt * 0.05);
    } else if (!onRoad && Math.abs(this.speed) > 6) {
      this.emit(pos.x, 0.15, pos.z, false);
    }

    const kmh = Math.abs(this.speed) * 3.6;
    if (kmh > this.save.bestKmh) this.save.bestKmh = Math.round(kmh);

    if (!this.boosting) this.nitro = Math.min(1, this.nitro + dt * 0.04);
  }

  private stepWalk(dt: number): void {
    const mx = this.input.walkX;
    const mz = this.input.walkZ;
    this.driver.rotation.y += -mx * 2.4 * dt;
    if (mz === 0) return;
    const heading = this.driver.rotation.y;
    const fx = -Math.sin(heading);
    const fz = -Math.cos(heading);
    const walkingSpeed = 9.5 * -mz;
    this.driver.position.x += fx * walkingSpeed * dt;
    this.driver.position.z += fz * walkingSpeed * dt;
    this.driver.position.x = THREE.MathUtils.clamp(this.driver.position.x, -900, 900);
    const stride = Math.sin(performance.now() * 0.014) * 0.45;
    this.driver.traverse((part) => {
      if (part.name === "arm" || part.name === "leg") {
        (part as THREE.Mesh).rotation.x = part.position.x < 0 ? stride : -stride;
      }
    });
  }

  private stepTraffic(dt: number): void {
    const player = this.isDriving ? this.built.group.position : this.driver.position;
    for (const npc of this.traffic) {
      npc.z -= npc.speed * dt;
      if (npc.z > player.z + 500) npc.z = player.z - 700 - Math.random() * 400;
      if (npc.z < player.z - 900) npc.z = player.z + 280 + Math.random() * 200;
      const pathFn = npc.path === "side" ? secondaryX : roadX;
      const heading = npc.path === "side" ? pathDir(secondaryX, npc.z) : roadDir(npc.z);
      npc.mesh.position.set(pathFn(npc.z) + npc.lane, 0, npc.z);
      npc.mesh.rotation.y = heading;
      if (this.isDriving) {
        const dx = this.built.group.position.x - npc.mesh.position.x;
        const dz = this.built.group.position.z - npc.mesh.position.z;
        if (dx * dx + dz * dz < 22) {
          if (this.mode === "career") this.careerCollisions++;
          this.speed *= 0.55;
          this.vx *= 0.55;
          this.vz *= 0.55;
          this.trauma = Math.min(1, this.trauma + 0.45);
          this.audio.bump();
          npc.z -= 18;
        }
      }
    }
  }

  private stepCollect(): void {
    const p = this.isDriving ? this.built.group.position : this.driver.position;
    for (const orb of this.world.collectibles) {
      if (!orb.visible || !orb.userData.collect) continue;
      const dx = p.x - orb.position.x;
      const dz = p.z - orb.position.z;
      if (dx * dx + dz * dz < 16) {
        this.world.takeCollectible(orb);
        this.save.cash += 120;
        this.audio.cash();
        this.announce("Pickup +$120", 1600);
        this.persist();
      }
    }
  }

  private stepCareer(): void {
    this.checkpointRing.rotation.z += 0.03;
    if (!this.gameStarted) return;
    if (this.mode !== "trial" || !this.isDriving) return;
    const dx = this.built.group.position.x - this.checkpoint.position.x;
    const dz = this.built.group.position.z - this.checkpoint.position.z;
    if (dx * dx + dz * dz > 81) return;
    if (this.mode === "trial") {
      this.trialGates++;
      this.nitro = 1;
      this.audio.checkpoint();
      if (this.trialGates >= TRIAL_GATES) {
        const best = this.save.bestTrialSeconds;
        const record = best === null || this.trialSeconds < best;
        if (record) this.save.bestTrialSeconds = this.trialSeconds;
        this.save.cash += 1200;
        this.checkpoint.visible = false;
        useGameStore.getState().setHud({
          trialGates: this.trialGates,
          trialSeconds: this.trialSeconds,
          driftScore: Math.floor(this.driftScore),
        });
        useGameStore.getState().setPhase("finished");
        this.persist();
      } else {
        this.placeCheckpoint(TRIAL_FIRST_Z - this.trialGates * TRIAL_SPACING);
        this.announce(`Gate ${this.trialGates}/${TRIAL_GATES} · Keep going!`);
      }
      return;
    }
  }

  private finishRace(place: number): void {
    const level = CAREER_LEVELS[this.careerLevel - 1];
    const won = place === 1;
    const medal = gradeCareer(this.careerSeconds, this.careerCollisions, level.targetSeconds);
    const alreadyRewarded = Boolean(this.save.careerRecords[level.id]);
    let box: {cash:number; carId?:string; modId?:ModId} | null = null;
    if (won) {
      box = firstWinReward(level.id, level.reward, alreadyRewarded, this.save.ownedMods, this.save.ownedCars);
      if (box) {
        this.save.cash += box.cash;
        if (box.modId) this.save.ownedMods.push(box.modId);
        if (box.carId) this.save.ownedCars.push(box.carId);
      }
      const record = { medal, seconds: this.careerSeconds };
      this.save.careerRecords[level.id] = betterRecord(this.save.careerRecords[level.id], record);
      this.audio.checkpoint();
      this.audio.celebrate();
      this.venue?.celebrate(-level.length);
    }
    const seasonCar = SEASON_CARS[level.session - 1];
    if (won && level.round === 10 && seasonCar && !this.save.ownedCars.includes(seasonCar.id)) {
      box = { ...(box ?? {cash:0}), carId:seasonCar.id };
      this.save.ownedCars.push(seasonCar.id);
      this.save.ownedMods.push(`signature-${seasonCar.id}`);
      this.save.carLoadouts[seasonCar.id] = {...STOCK};
    }
    if (won) this.save.level = Math.max(this.save.level, Math.min(CAREER_LEVELS.length, level.id + 1));
    this.victoryAt = performance.now();
    const store = useGameStore.getState();
    store.setCareerResult({
      level: level.id, medal, seconds: this.careerSeconds, collisions: this.careerCollisions,
      driftScore: Math.floor(this.driftScore), reward: box?.cash ?? 0, box, alreadyRewarded,
      place, damage: Math.round(this.damage), won,
    });
    this.gameStarted = false;
    this.speed = this.vx = this.vz = 0;
    this.raceFinish.visible = false;
    for (const rival of this.raceRivals) rival.mesh.visible = false;
    for (const barrier of this.raceBarriers) barrier.mesh.visible = false;
    store.setPhase("victory");
    this.persist();
  }

  private stepParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.vy -= 6 * dt;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, p.life / p.max) * (p.spark ? 0.85 : 0.45);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        mat.dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number): void {
    const follow = 1 - Math.exp(-5.2 * dt);
    const target = this.isDriving ? this.built.group.position : this.driver.position;
    const heading = this.isDriving ? this.yaw : this.driver.rotation.y;
    const fx = -Math.sin(heading);
    const fz = -Math.cos(heading);
    let dist = this.cameraMode === "far" ? 16 : this.cameraMode === "hood" ? 0.2 : 11.5;
    let height = this.cameraMode === "far" ? 7.2 : this.cameraMode === "hood" ? 1.55 : 5.1;
    if (!this.isDriving) {
      dist = 7.2;
      height = 4.2;
    }
    if (this.cameraMode === "hood" && this.isDriving) {
      const desiredX = target.x + fx * 2.2;
      const desiredY = target.y + 1.55;
      const desiredZ = target.z + fz * 2.2;
      this.camX += (desiredX - this.camX) * follow;
      this.camY += (desiredY - this.camY) * follow;
      this.camZ += (desiredZ - this.camZ) * follow;
      this.lookX += (target.x + fx * 18 - this.lookX) * follow;
      this.lookY += (1.1 - this.lookY) * follow;
      this.lookZ += (target.z + fz * 18 - this.lookZ) * follow;
    } else {
      const desiredX = target.x - fx * dist;
      const desiredY = target.y + height;
      const desiredZ = target.z - fz * dist;
      this.camX += (desiredX - this.camX) * follow;
      this.camY += (desiredY - this.camY) * follow;
      this.camZ += (desiredZ - this.camZ) * follow;
      this.lookX += (target.x + fx * 10 - this.lookX) * follow;
      this.lookY += ((this.isDriving ? 1.25 : 1.5) - this.lookY) * follow;
      this.lookZ += (target.z + fz * 10 - this.lookZ) * follow;
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.save.settings.shake && this.trauma > 0.01) {
      const mag = this.trauma * this.trauma * 0.45;
      shakeX = (Math.random() - 0.5) * mag;
      shakeY = (Math.random() - 0.5) * mag;
      this.trauma = Math.max(0, this.trauma - dt * 1.8);
    } else {
      this.trauma = Math.max(0, this.trauma - dt * 1.8);
    }

    this.camera.position.set(this.camX + shakeX, this.camY + shakeY, this.camZ);
    this.camera.lookAt(this.lookX, this.lookY, this.lookZ);
    const speedNorm = Math.min(1, Math.abs(this.speed) / 50);
    const fovTarget = (this.cameraMode === "hood" ? 68 : 62) + speedNorm * 8 + (this.boosting ? 6 : 0);
    this.camera.fov += (fovTarget - this.camera.fov) * (1 - Math.exp(-3 * dt));
    this.camera.updateProjectionMatrix();

    this.sun.position.set(target.x - 180, 420, target.z + 160);
    this.sun.target.position.copy(target);
    this.sun.target.updateMatrixWorld();
    if (!this.sun.target.parent) this.scene.add(this.sun.target);
  }

  // Render the simulation's straight distance coordinates on the closed circuit.
  private prepareCircuitRender(): (() => void) | undefined {
    if (!this.circuit) return;
    const currentZ = this.built.group.position.z;
    const current = this.circuit.frame(-currentZ);
    const transform = this.circuitTransform;
    transform.makeTranslation(0, 0, currentZ)
      .multiply(new THREE.Matrix4().makeRotationY(-current.yaw))
      .multiply(new THREE.Matrix4().makeTranslation(-current.x, 0, -current.z));
    const staticGroups = [this.circuit.group, ...(this.venue ? [this.venue.group] : [])];
    for (const group of staticGroups) {
      group.matrixAutoUpdate = false;
      group.matrix.copy(transform);
      group.matrixWorldNeedsUpdate = true;
    }
    const objects = [...this.raceScenery.children, this.raceFinish];
    for (const obj of objects) {
      const f = this.circuit.frame(-obj.position.z);
      const lane = obj.position.x;
      const physical = new THREE.Matrix4().compose(
        new THREE.Vector3(f.x + Math.cos(f.yaw) * lane, obj.position.y, f.z - Math.sin(f.yaw) * lane),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.yaw + obj.rotation.y),
        obj.scale,
      );
      obj.matrixAutoUpdate = false;
      obj.matrix.multiplyMatrices(transform, physical);
      obj.matrixWorldNeedsUpdate = true;
    }
    return () => { for (const obj of objects) obj.matrixAutoUpdate = true; };
  }

  private tick(): void {
    if (this.disposed) return;
    const elapsed = this.clock.getDelta();
    const delta = Math.min(elapsed, 0.05);
    if (this.mode === "trial" && useGameStore.getState().phase === "playing") {
      this.trialSeconds += elapsed;
    }
    this.accumulator += delta;
    let steps = 0;
    while (this.accumulator >= FIXED && steps < 5) {
      this.input.beginStep();
      this.step(FIXED);
      this.accumulator -= FIXED;
      steps++;
    }
    if (this.accumulator >= FIXED) this.accumulator = 0;

    const phase = useGameStore.getState().phase;
    const playerZ = this.isDriving ? this.built.group.position.z : this.driver.position.z;
    this.world.updateVisuals(delta, playerZ);
    this.stepParticles(delta);
    if (phase === "victory") {
      const t = (performance.now() - this.victoryAt) * 0.00035;
      const p = this.built.group.position;
      this.camera.position.set(p.x + Math.cos(t + 0.7) * 13, 5.5 + Math.sin(t) * 2, p.z + Math.sin(t + 0.7) * 13);
      this.camera.lookAt(p.x, 1.8, p.z);
    } else if (phase !== "garage" && phase !== "career") this.updateCamera(delta);
    else {
      this.camera.position.set(
        Math.sin(this.built.group.rotation.y * 0.35) * 11 + 2,
        425.4,
        Math.cos(this.built.group.rotation.y * 0.35) * 11 + 4,
      );
      this.camera.lookAt(0, this.displayWidth() > 700 ? 421.5 : 414, 0);
    }

    const speedNorm = Math.min(1, Math.abs(this.speed) / this.car().maxSpeed);
    this.audio.setEngine(speedNorm, this.input.throttle, this.drifting, !this.isDriving || phase !== "playing");

    this.hudAcc += delta;
    if (this.hudAcc > 0.08) {
      this.hudAcc = 0;
      this.pushHud();
    }

    if (phase === "playing" && this.mode === "career") {
      for (const rival of this.raceRivals) {
        rival.mesh.visible = rival.mesh.position.distanceToSquared(this.camera.position) > 49;
      }
    }
    this.venue?.update(delta);
    const restore = this.prepareCircuitRender();
    this.renderer.render(this.scene, this.camera);
    restore?.();
  }

  private pushHud(): void {
    const kmh = Math.round(Math.abs(this.speed) * 3.6);
    let gear = 1;
    if (kmh >= 25) gear = 2;
    if (kmh >= 50) gear = 3;
    if (kmh >= 80) gear = 4;
    if (kmh >= 115) gear = 5;
    if (kmh >= 150) gear = 6;
    const player = this.isDriving ? this.built.group.position : this.driver.position;
    const destination = this.mode === "career" ? this.raceFinish.position : this.checkpoint.position;
    const dx = destination.x - player.x;
    const dz = destination.z - player.z;
    const heading = this.isDriving ? this.yaw : this.driver.rotation.y;
    const bearing = Math.atan2(-dx, -dz) - heading;
    const now = performance.now();
    const prompt =
      now < this.noticeUntil
        ? useGameStore.getState().hud.prompt
        : !this.gameStarted
          ? ""
          : this.isDriving
            ? ""
            : this.nearCar()
              ? "E  ·  Enter the car"
              : "Find your car  ·  E to drive";
    useGameStore.getState().setHud({
      speed: this.isDriving ? kmh : 0,
      gear: this.isDriving ? gear : 0,
      nitro: this.nitro,
      drifting: this.drifting,
      boosting: this.boosting,
      onFoot: !this.isDriving && this.gameStarted,
      nearCar: this.nearCar(),
      prompt,
      onRoad: this.world.nearestRoad(this.built.group.position.x, this.built.group.position.z).onRoad,
      camera: this.cameraMode,
      gateDistance: Math.round(Math.hypot(dx, dz)),
      gateBearing: -Math.atan2(Math.sin(bearing), Math.cos(bearing)),
      trialGates: this.trialGates,
      trialSeconds: this.trialSeconds,
      driftScore: Math.floor(this.driftScore),
      careerGates: this.careerGates,
      careerSeconds: this.careerSeconds,
      careerTarget: CAREER_LEVELS[this.careerLevel - 1].targetSeconds,
      racePlace: this.mode === "career" ? racePlace(this.raceRivals.filter((rival) => rival.finished || rival.z < player.z).length) : 1,
      raceDistance: Math.max(0, Math.round(-player.z)),
      raceLength: CAREER_LEVELS[this.careerLevel - 1].length,
      damage: Math.round(this.damage),
      impact: performance.now() < this.impactUntil ? this.impactText : "",
      rivalName: CAREER_LEVELS[this.careerLevel - 1].rival,
      specialRace: CAREER_LEVELS[this.careerLevel - 1].special,
      raceCountdown: Math.ceil(this.raceCountdown),
      rivalDamage: Math.round(this.raceRivals.find((rival) => rival.boss)?.damage ?? 0),
    });
  }

  drawMinimap(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const p = this.isDriving ? this.built.group.position : this.driver.position;
    ctx.clearRect(0, 0, w, h);
    if (this.circuit && this.mode === "career") {
      const circuit = this.circuit;
      const points = Array.from({length: 161}, (_, i) => circuit.frame(i / 160 * circuit.length));
      const xs = points.map(f => f.x), zs = points.map(f => f.z);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
      const scale = Math.min((w-26)/(maxX-minX), (h-26)/(maxZ-minZ));
      const mx = (x: number) => w/2 + (x-(minX+maxX)/2)*scale;
      const mz = (z: number) => h/2 + (z-(minZ+maxZ)/2)*scale;
      ctx.fillStyle = "#123c2b"; ctx.fillRect(0,0,w,h);
      ctx.beginPath();
      points.forEach((f,i) => { if(i===0) ctx.moveTo(mx(f.x),mz(f.z)); else ctx.lineTo(mx(f.x),mz(f.z)); });
      ctx.closePath(); ctx.lineJoin="round"; ctx.lineWidth=7; ctx.strokeStyle="#8acb99"; ctx.stroke();
      ctx.lineWidth=3; ctx.strokeStyle="#eaffef"; ctx.stroke();
      const f = circuit.frame(-p.z);
      ctx.save(); ctx.translate(mx(f.x),mz(f.z)); ctx.rotate(this.yaw+f.yaw);
      ctx.fillStyle="#fff"; ctx.beginPath(); ctx.moveTo(0,-7); ctx.lineTo(5,5); ctx.lineTo(-5,5); ctx.closePath(); ctx.fill(); ctx.restore();
      return;
    }
    ctx.fillStyle = "#6f9a5c";
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(this.yaw);
    const scale = 0.22;
    const mapX = (x: number) => (x - p.x) * scale;
    const mapY = (z: number) => (z - p.z) * scale;
    ctx.strokeStyle = "#3e464c";
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let z = p.z - 280; z <= p.z + 280; z += 18) {
      const x = mapX(roadX(z));
      const y = mapY(z);
      if (z === p.z - 280) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = "#5a6168";
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let z = p.z - 280; z <= p.z + 280; z += 18) {
      const x = mapX(roadX(z) + 78);
      const y = mapY(z);
      if (z === p.z - 280) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    if (this.checkpoint.visible || this.raceFinish.visible) {
      const destination = this.mode === "career" ? this.raceFinish.position : this.checkpoint.position;
      ctx.fillStyle = "#e8eef6";
      ctx.beginPath();
      ctx.arc(mapX(destination.x), mapY(destination.z), 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = "#d8dee8";
    ctx.beginPath();
    ctx.moveTo(w / 2, h / 2 - 7);
    ctx.lineTo(w / 2 + 5, h / 2 + 6);
    ctx.lineTo(w / 2 - 5, h / 2 + 6);
    ctx.closePath();
    ctx.fill();
  }

  private displayWidth(): number {
    if (!window.matchMedia("(pointer: coarse) and (hover: none)").matches) return window.innerWidth;
    return this.renderer.domElement.parentElement?.clientWidth || window.innerWidth;
  }

  resize(): void {
    const canvas = this.renderer.domElement;
    const parent = canvas.parentElement;
    const w = parent?.clientWidth || window.innerWidth;
    const h = parent?.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  dispose(): void {
    this.disposed = true;
    this.rafStop?.();
    this.unbindInput();
    window.removeEventListener("resize", this.boundResize);
    this.mobileResizeObserver?.disconnect();
    document.removeEventListener("visibilitychange", this.boundHide);
    this.audio.dispose();
    this.venue?.dispose();
    this.venue = null;
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      geometries.add(mesh.geometry);
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(material);
    });
    const textures = new Set<THREE.Texture>();
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) textures.add(value);
      }
      material.dispose();
    }
    for (const texture of textures) texture.dispose();
    for (const geometry of geometries) geometry.dispose();
    this.renderer.dispose();
    if (window.__controlsTest) delete window.__controlsTest;
  }
}

declare global {
  interface Window {
    __controlsTest?: {
      getYaw: () => number;
      getSpeed: () => number;
      setSteer?: (v: number) => void;
      setKeys?: (codes: string[]) => void;
    };
  }
}
