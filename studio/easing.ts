/**
 * Deterministic easing, interpolation, keyframe, and PRNG utilities.
 * Always use createRng(seed) instead of Math.random() so every frame
 * renders identically in live preview and MP4 export.
 */

export function clamp(value: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

export function mapRange(
  value: number,
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number,
  shouldClamp = true
): number {
  const t = (value - inMin) / (inMax - inMin || 1);
  const k = shouldClamp ? clamp(t) : t;
  return lerp(outMin, outMax, k);
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1));
  return t * t * (3 - 2 * t);
}

export const ease = {
  linear: (t: number) => clamp(t),
  inQuad: (t: number) => {
    const x = clamp(t);
    return x * x;
  },
  outQuad: (t: number) => {
    const x = clamp(t);
    return 1 - (1 - x) * (1 - x);
  },
  inOutQuad: (t: number) => {
    const x = clamp(t);
    return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  },
  outCubic: (t: number) => 1 - Math.pow(1 - clamp(t), 3),
  inCubic: (t: number) => Math.pow(clamp(t), 3),
  inOutCubic: (t: number) => {
    const x = clamp(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  },
  outQuart: (t: number) => 1 - Math.pow(1 - clamp(t), 4),
  outExpo: (t: number) => {
    const x = clamp(t);
    return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
  },
  outBack: (t: number, overshoot = 1.70158) => {
    const x = clamp(t);
    const c3 = overshoot + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2);
  },
  outElastic: (t: number) => {
    const x = clamp(t);
    if (x === 0 || x === 1) return x;
    const c4 = (2 * Math.PI) / 3;
    return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
  },
  spring: (t: number, stiffness = 9, damping = 5.5) => {
    const x = clamp(t);
    return 1 - Math.exp(-damping * x) * Math.cos(stiffness * x);
  },
};

export interface Keyframe {
  t: number;
  v: number;
  easing?: (t: number) => number;
}

export function sampleKeyframes(frames: Keyframe[], time: number): number {
  if (frames.length === 0) return 0;
  if (time <= frames[0].t) return frames[0].v;
  if (time >= frames[frames.length - 1].t) return frames[frames.length - 1].v;
  for (let i = 0; i < frames.length - 1; i++) {
    const a = frames[i];
    const b = frames[i + 1];
    if (time >= a.t && time <= b.t) {
      const local = (time - a.t) / (b.t - a.t || 1);
      const fn = b.easing ?? ease.inOutCubic;
      return lerp(a.v, b.v, fn(local));
    }
  }
  return frames[frames.length - 1].v;
}

/** Deterministic Mulberry32 PRNG — returns values in [0, 1). */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
