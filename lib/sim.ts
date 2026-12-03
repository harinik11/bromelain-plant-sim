// Shared, mutable simulation state. Read inside useFrame (no React re-renders at 60fps).
export type Mode = 'bromelain' | 'alum';

export const P = { playing: true, speed: 1, dose: 10, turb: 850, mode: 'bromelain' as Mode, step: 0, xray: false };
export const clock = { t: 0, swirl: 0, rake: 0, flow: 0, speedEff: 1 };

export const TIMESCALE = 10; // simulated seconds per real second at 1x
export const CYCLE = 960; // one batch: 16 simulated minutes
export const FILL = 40;
export const XFER0 = 240;
export const XFER1 = 270;

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (x: number) => { const c = clamp(x); return c * c * (3 - 2 * c); };
export const win = (t: number, a: number, b: number) => (t >= a && t <= b ? 1 : 0);

// Dose response: saturating curve normalised so 10% v/v == 1.0 (optimal)
export const doseF = () =>
  P.mode === 'alum' ? 1 : clamp((1 - Math.exp(-P.dose / 3.5)) / (1 - Math.exp(-10 / 3.5)), 0, 1.03);
export const efficiency = () => (P.mode === 'alum' ? 0.92 : 0.93 * doseF());

export const flocAt = (t: number) => clamp((t - 20) / 220) * Math.min(1, doseF());
export const settleAt = (t: number) => clamp(((t - XFER0) / 660) * Math.max(0.35, Math.min(1, doseF())));
export const ntuAt = (t: number) => P.turb * (1 - efficiency() * ease(settleAt(t)));

export const mixAt = (t: number) =>
  t < 55 ? 1 : t < 240 ? 1 - 0.82 * ease((t - 55) / 10) : 0.18 * (1 - ease((t - 240) / 20));

export const influentLevel = (t: number) =>
  t < FILL ? 1 - 0.45 * ease(t / FILL) : 0.55 + 0.45 * ease((t - FILL) / 700);
export const reactorLevel = (t: number) =>
  t < FILL ? ease(t / FILL) : t < XFER0 ? 1 : t < XFER1 ? 1 - ease((t - XFER0) / (XFER1 - XFER0)) : 0;
export const clarLevel = (t: number) =>
  t < XFER0 ? 0 : t < XFER1 ? ease((t - XFER0) / (XFER1 - XFER0)) : t < 930 ? 1 : 1 - ease((t - 930) / 30);
export const clearTankLevel = (t: number) => (t < 930 ? 0.15 + 0.75 * ease((t - 400) / 500) : 0.9 * (1 - ease((t - 930) / 30)) + 0.1);
export const compostLevel = (t: number) => (t < 930 ? ease((t - 780) / 120) : 1 - ease((t - 930) / 30));

export const phaseAt = (t: number) =>
  t < 60 ? 'Phase A · Rapid mix + dosing' :
  t < 240 ? 'Phase B · Slow flocculation' :
  t < XFER1 ? 'Transfer to clarifier' :
  t < 900 ? 'Gravity sedimentation' : 'Recovery & discharge';

export const fmtTime = (t: number) => {
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};
