export type ActionId = "gas" | "brake" | "left" | "right" | "nitro" | "drift" | "enter" | "reverse";

const GAME_CODES = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "KeyE",
  "KeyC",
  "KeyP",
  "KeyR",
  "Space",
  "ShiftLeft",
  "ShiftRight",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Escape",
  "Enter",
]);

function radialDeadzone(x: number, y: number, dz = 0.18): { x: number; y: number } {
  const m = Math.hypot(x, y);
  if (m < dz) return { x: 0, y: 0 };
  const scale = (m - dz) / (1 - dz) / m;
  return { x: x * scale, y: y * scale };
}

export class Input {
  keys = new Set<string>();
  forced: Set<string> | null = null;
  pointers = new Map<number, ActionId>();
  justPressed = new Set<string>();
  private prevCodes = new Set<string>();
  edgeBuffer: string[] = [];
  steerOverride: number | null = null;
  padSteer = 0;
  padGas = 0;
  padBrake = 0;
  padNitro = false;
  padDrift = false;
  private prevPadY = false;
  private prevPadStart = false;

  attach(target: Window | HTMLElement = window): () => void {
    const onDown = (event: KeyboardEvent) => {
      const element = event.target as HTMLElement | null;
      if (element?.closest?.("input, textarea, select, [contenteditable=true]") && !["Escape", "KeyP"].includes(event.code)) return;
      if (element?.closest?.("button") && (event.code === "Enter" || event.code === "Space")) return;
      if (GAME_CODES.has(event.code)) event.preventDefault();
      if (!event.repeat) this.edgeBuffer.push(event.code);
      this.keys.add(event.code);
    };
    const onUp = (event: KeyboardEvent) => {
      this.keys.delete(event.code);
    };
    const clear = () => {
      this.keys.clear();
      this.pointers.clear();
      this.padSteer = 0;
      this.padGas = 0;
      this.padBrake = 0;
    };

    target.addEventListener("keydown", onDown as EventListener);
    target.addEventListener("keyup", onUp as EventListener);
    window.addEventListener("blur", clear);
    const onVisibilityChange = () => {
      if (document.hidden) clear();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      target.removeEventListener("keydown", onDown as EventListener);
      target.removeEventListener("keyup", onUp as EventListener);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }

  setKeys(codes: string[]): void {
    this.forced = new Set(codes);
  }

  setSteer(value: number): void {
    this.steerOverride = value;
  }

  setTouch(id: ActionId, down: boolean, pointerId: number): void {
    if (down) this.pointers.set(pointerId, id);
    else {
      for (const [pid, action] of this.pointers) {
        if (action === id && (pointerId === -1 || pid === pointerId)) this.pointers.delete(pid);
      }
    }
  }

  private active(): Set<string> {
    return this.forced ?? this.keys;
  }

  private holding(id: ActionId): boolean {
    for (const action of this.pointers.values()) if (action === id) return true;
    return false;
  }

  pollGamepad(): void {
    const pads = navigator.getGamepads?.() ?? [];
    this.padSteer = 0;
    this.padGas = 0;
    this.padBrake = 0;
    this.padNitro = false;
    this.padDrift = false;
    for (const pad of pads) {
      if (!pad || pad.mapping !== "standard") continue;
      const stick = radialDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
      this.padSteer += -stick.x;
      if (pad.buttons[15]?.pressed) this.padSteer -= 1;
      if (pad.buttons[14]?.pressed) this.padSteer += 1;
      this.padGas = Math.max(this.padGas, pad.buttons[7]?.value ?? 0, pad.buttons[0]?.pressed ? 1 : 0);
      this.padBrake = Math.max(this.padBrake, pad.buttons[6]?.value ?? 0, pad.buttons[1]?.pressed ? 1 : 0);
      this.padNitro = this.padNitro || Boolean(pad.buttons[2]?.pressed);
      this.padDrift = this.padDrift || Boolean(pad.buttons[5]?.pressed) || Boolean(pad.buttons[4]?.pressed);
      const y = Boolean(pad.buttons[3]?.pressed);
      if (y && !this.prevPadY) this.edgeBuffer.push("KeyE");
      this.prevPadY = y;
      const start = Boolean(pad.buttons[9]?.pressed);
      if (start && !this.prevPadStart) this.edgeBuffer.push("KeyP");
      this.prevPadStart = start;
    }
    this.padSteer = Math.max(-1, Math.min(1, this.padSteer));
  }

  beginStep(): void {
    this.pollGamepad();
    const now = this.active();
    this.justPressed.clear();
    for (const code of now) {
      if (!this.prevCodes.has(code)) this.justPressed.add(code);
    }
    for (const code of this.edgeBuffer) this.justPressed.add(code);
    this.edgeBuffer = [];
    this.prevCodes = new Set(now);
  }

  get throttle(): number {
    const k = this.active();
    if (this.holding("gas") || k.has("KeyW") || k.has("ArrowUp")) return 1;
    return this.padGas;
  }

  get brake(): number {
    const k = this.active();
    if (this.holding("brake") || k.has("KeyS") || k.has("ArrowDown")) return 1;
    return this.padBrake;
  }

  get reverse(): boolean {
    return this.holding("reverse");
  }

  get touchBrake(): boolean {
    return this.holding("brake");
  }

  get steer(): number {
    if (this.steerOverride != null) return this.steerOverride;
    const k = this.active();
    let value = this.padSteer;
    if (this.holding("left") || k.has("KeyA") || k.has("ArrowLeft")) value += 1;
    if (this.holding("right") || k.has("KeyD") || k.has("ArrowRight")) value -= 1;
    return Math.max(-1, Math.min(1, value));
  }

  get nitro(): boolean {
    const k = this.active();
    return this.holding("nitro") || k.has("ShiftLeft") || k.has("ShiftRight") || this.padNitro;
  }

  get drift(): boolean {
    const k = this.active();
    return this.holding("drift") || k.has("Space") || this.padDrift;
  }

  get walkX(): number {
    const k = this.active();
    let x = 0;
    if (k.has("KeyD") || k.has("ArrowRight") || this.holding("right")) x += 1;
    if (k.has("KeyA") || k.has("ArrowLeft") || this.holding("left")) x -= 1;
    return x + -this.padSteer;
  }

  get walkZ(): number {
    const k = this.active();
    let z = 0;
    if (k.has("KeyW") || k.has("ArrowUp") || this.holding("gas")) z -= 1;
    if (k.has("KeyS") || k.has("ArrowDown") || this.holding("brake")) z += 1;
    return z;
  }

  consumed(code: string): boolean {
    return this.justPressed.has(code);
  }
}
