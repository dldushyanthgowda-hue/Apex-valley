export const TRIAL_GATES = 5;
export const TRIAL_FIRST_Z = -280;
export const TRIAL_SPACING = 300;

export function formatTime(seconds: number): string {
  const centiseconds = Math.max(0, Math.floor(seconds * 100));
  const minutes = Math.floor(centiseconds / 6000);
  const whole = Math.floor(centiseconds / 100) % 60;
  const fraction = centiseconds % 100;
  return `${minutes}:${String(whole).padStart(2, "0")}.${String(fraction).padStart(2, "0")}`;
}

export function driftPoints(speed: number, steer: number, dt: number): number {
  if (Math.abs(speed) < 8 || Math.abs(steer) < 0.2) return 0;
  return Math.abs(speed) * Math.abs(steer) * dt * 3;
}
