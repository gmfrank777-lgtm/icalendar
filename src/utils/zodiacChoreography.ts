import type { ZodiacKey } from '../data/lunarCalendar';

export interface ZodiacFrame {
  /** Normalized loop progress [0, 1) */
  progress: number;
  /** Horizontal position in px along the full-width stage */
  x: number;
  /** Vertical offset in px (negative = up/airborne, positive = crouch) */
  y: number;
  /** Whole-body rotation in degrees */
  bodyRotate: number;
  /** Body horizontal scale */
  bodyScaleX: number;
  /** Body vertical scale */
  bodyScaleY: number;
  /** Articulated head/neck rotation in degrees */
  headRotate: number;
  /** Articulated head vertical shift in SVG units */
  headY: number;
  /** Primary leg pair swing in degrees */
  legAAngle: number;
  /** Secondary leg pair swing in degrees */
  legBAngle: number;
  /** Tail sway / wag / swish angle in degrees */
  tailAngle: number;
  /** Ear / wing / mane articulation angle in degrees */
  earAngle: number;
  /** Species-specific secondary visual cue (pearl, dust, butterfly, tongue, crow rings, breath...) */
  fxOpacity: number;
  fxX: number;
  fxY: number;
  fxScale: number;
  /** Continuous subtle horizontal background parallax drift in px */
  bgDrift: number;
  /** Semantic phase label for clarity and testing */
  phase: string;
}

export const ZODIAC_CYCLE_SECONDS: Record<ZodiacKey, number> = {
  rat: 18,
  ox: 24,
  tiger: 20,
  rabbit: 19,
  dragon: 19,
  snake: 22,
  horse: 17,
  goat: 21,
  monkey: 18,
  rooster: 21,
  dog: 19,
  pig: 22,
};

/** Start each zodiac slightly on-stage so it is immediately visible when switching tabs/years */
export const ZODIAC_INITIAL_PHASE: Record<ZodiacKey, number> = {
  rat: 0.12,
  ox: 0.16,
  tiger: 0.14,
  rabbit: 0.12,
  dragon: 0.15,
  snake: 0.16,
  horse: 0.14,
  goat: 0.15,
  monkey: 0.12,
  rooster: 0.14,
  dog: 0.13,
  pig: 0.16,
};

type EaseMode = 'linear' | 'smooth' | 'easeIn' | 'easeOut';

interface MotionSegment {
  p0: number;
  p1: number;
  f0: number;
  f1: number;
  ease: EaseMode;
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function smoothstep(u: number): number {
  const c = clamp01(u);
  return c * c * (3 - 2 * c);
}

function applyEase(u: number, mode: EaseMode): number {
  const c = clamp01(u);
  switch (mode) {
    case 'linear':
      return c;
    case 'smooth':
      return smoothstep(c);
    case 'easeIn':
      return c * c;
    case 'easeOut':
      return 1 - (1 - c) * (1 - c);
  }
}

function parabola(u: number): number {
  const c = clamp01(u);
  return 4 * c * (1 - c);
}

/** Soft envelope that ramps 0 -> 1 -> 0 at segment edges */
function bellEnvelope(u: number, edge = 0.18): number {
  const c = clamp01(u);
  if (c < edge) return smoothstep(c / edge);
  if (c > 1 - edge) return smoothstep((1 - c) / edge);
  return 1;
}

function evaluateSegments(p: number, segments: readonly MotionSegment[]): { frac: number; speed: number } {
  for (const seg of segments) {
    if (p >= seg.p0 && p <= seg.p1) {
      const span = Math.max(1e-6, seg.p1 - seg.p0);
      const u = clamp01((p - seg.p0) / span);
      const e = applyEase(u, seg.ease);
      const frac = seg.f0 + (seg.f1 - seg.f0) * e;
      const df = Math.abs(seg.f1 - seg.f0);
      if (df < 1e-6) return { frac, speed: 0 };
      const rawSpeed = (df / span) * bellEnvelope(u, 0.12);
      return { frac, speed: rawSpeed };
    }
  }
  const last = segments[segments.length - 1];
  return { frac: last ? last.f1 : p, speed: 0 };
}

function mapStageX(frac: number, stageWidth: number): number {
  const startX = -64;
  const endX = Math.max(240, stageWidth) + 22;
  return startX + frac * (endX - startX);
}

const RAT_SEGMENTS: readonly MotionSegment[] = [
  { p0: 0.0, p1: 0.18, f0: 0.0, f1: 0.25, ease: 'easeOut' },
  { p0: 0.18, p1: 0.30, f0: 0.25, f1: 0.25, ease: 'linear' },
  { p0: 0.30, p1: 0.50, f0: 0.25, f1: 0.57, ease: 'smooth' },
  { p0: 0.50, p1: 0.65, f0: 0.57, f1: 0.57, ease: 'linear' },
  { p0: 0.65, p1: 1.0, f0: 0.57, f1: 1.0, ease: 'easeIn' },
];

const OX_SEGMENTS: readonly MotionSegment[] = [
  { p0: 0.0, p1: 0.34, f0: 0.0, f1: 0.40, ease: 'smooth' },
  { p0: 0.34, p1: 0.58, f0: 0.40, f1: 0.40, ease: 'linear' },
  { p0: 0.58, p1: 1.0, f0: 0.40, f1: 1.0, ease: 'smooth' },
];

const TIGER_SEGMENTS: readonly MotionSegment[] = [
  { p0: 0.0, p1: 0.28, f0: 0.0, f1: 0.27, ease: 'smooth' },
  { p0: 0.28, p1: 0.35, f0: 0.27, f1: 0.27, ease: 'linear' },
  { p0: 0.35, p1: 0.47, f0: 0.27, f1: 0.53, ease: 'easeOut' },
  { p0: 0.47, p1: 0.70, f0: 0.53, f1: 0.75, ease: 'smooth' },
  { p0: 0.70, p1: 0.80, f0: 0.75, f1: 0.75, ease: 'linear' },
  { p0: 0.80, p1: 1.0, f0: 0.75, f1: 1.0, ease: 'smooth' },
];

const RABBIT_SEGMENTS: readonly MotionSegment[] = [
  { p0: 0.0, p1: 0.11, f0: 0.0, f1: 0.12, ease: 'smooth' },
  { p0: 0.11, p1: 0.22, f0: 0.12, f1: 0.24, ease: 'smooth' },
  { p0: 0.22, p1: 0.33, f0: 0.24, f1: 0.36, ease: 'smooth' },
  { p0: 0.33, p1: 0.51, f0: 0.36, f1: 0.36, ease: 'linear' },
  { p0: 0.51, p1: 0.60, f0: 0.36, f1: 0.48, ease: 'smooth' },
  { p0: 0.60, p1: 0.69, f0: 0.48, f1: 0.60, ease: 'smooth' },
  { p0: 0.69, p1: 0.80, f0: 0.60, f1: 0.75, ease: 'easeOut' },
  { p0: 0.80, p1: 0.90, f0: 0.75, f1: 0.88, ease: 'smooth' },
  { p0: 0.90, p1: 1.0, f0: 0.88, f1: 1.0, ease: 'smooth' },
];

const SNAKE_SEGMENTS: readonly MotionSegment[] = [
  { p0: 0.0, p1: 0.36, f0: 0.0, f1: 0.42, ease: 'smooth' },
  { p0: 0.36, p1: 0.55, f0: 0.42, f1: 0.42, ease: 'linear' },
  { p0: 0.55, p1: 1.0, f0: 0.42, f1: 1.0, ease: 'smooth' },
];

const HORSE_SEGMENTS: readonly MotionSegment[] = [
  { p0: 0.0, p1: 0.42, f0: 0.0, f1: 0.49, ease: 'easeOut' },
  { p0: 0.42, p1: 0.56, f0: 0.49, f1: 0.50, ease: 'smooth' },
  { p0: 0.56, p1: 1.0, f0: 0.50, f1: 1.0, ease: 'easeIn' },
];

const GOAT_SEGMENTS: readonly MotionSegment[] = [
  { p0: 0.0, p1: 0.26, f0: 0.0, f1: 0.26, ease: 'smooth' },
  { p0: 0.26, p1: 0.39, f0: 0.26, f1: 0.44, ease: 'smooth' },
  { p0: 0.39, p1: 0.61, f0: 0.44, f1: 0.44, ease: 'linear' },
  { p0: 0.61, p1: 1.0, f0: 0.44, f1: 1.0, ease: 'smooth' },
];

const MONKEY_SEGMENTS: readonly MotionSegment[] = [
  { p0: 0.0, p1: 0.22, f0: 0.0, f1: 0.25, ease: 'smooth' },
  { p0: 0.22, p1: 0.39, f0: 0.25, f1: 0.50, ease: 'smooth' },
  { p0: 0.39, p1: 0.56, f0: 0.50, f1: 0.50, ease: 'linear' },
  { p0: 0.56, p1: 0.71, f0: 0.50, f1: 0.67, ease: 'smooth' },
  { p0: 0.71, p1: 0.86, f0: 0.67, f1: 0.84, ease: 'smooth' },
  { p0: 0.86, p1: 1.0, f0: 0.84, f1: 1.0, ease: 'smooth' },
];

const ROOSTER_SEGMENTS: readonly MotionSegment[] = [
  { p0: 0.0, p1: 0.23, f0: 0.0, f1: 0.27, ease: 'smooth' },
  { p0: 0.23, p1: 0.38, f0: 0.27, f1: 0.27, ease: 'linear' },
  { p0: 0.38, p1: 0.56, f0: 0.27, f1: 0.57, ease: 'smooth' },
  { p0: 0.56, p1: 0.74, f0: 0.57, f1: 0.57, ease: 'linear' },
  { p0: 0.74, p1: 1.0, f0: 0.57, f1: 1.0, ease: 'smooth' },
];

const DOG_SEGMENTS: readonly MotionSegment[] = [
  { p0: 0.0, p1: 0.25, f0: 0.0, f1: 0.27, ease: 'smooth' },
  { p0: 0.25, p1: 0.39, f0: 0.27, f1: 0.27, ease: 'linear' },
  { p0: 0.39, p1: 0.53, f0: 0.27, f1: 0.47, ease: 'smooth' },
  { p0: 0.53, p1: 0.67, f0: 0.47, f1: 0.67, ease: 'smooth' },
  { p0: 0.67, p1: 0.77, f0: 0.67, f1: 0.67, ease: 'linear' },
  { p0: 0.77, p1: 1.0, f0: 0.67, f1: 1.0, ease: 'smooth' },
];

const PIG_SEGMENTS: readonly MotionSegment[] = [
  { p0: 0.0, p1: 0.32, f0: 0.0, f1: 0.37, ease: 'smooth' },
  { p0: 0.32, p1: 0.50, f0: 0.37, f1: 0.37, ease: 'linear' },
  { p0: 0.50, p1: 0.63, f0: 0.37, f1: 0.37, ease: 'linear' },
  { p0: 0.63, p1: 1.0, f0: 0.37, f1: 1.0, ease: 'smooth' },
];

function applyJoyOverlay(frame: ZodiacFrame, joyProgress: number): ZodiacFrame {
  if (joyProgress <= 0 || joyProgress >= 1) return frame;
  const arc = parabola(joyProgress);
  return {
    ...frame,
    y: frame.y - 7.5 * arc,
    bodyScaleX: frame.bodyScaleX * (1 + 0.04 * Math.sin(joyProgress * Math.PI * 2)),
    bodyScaleY: frame.bodyScaleY * (1 + 0.06 * arc),
    tailAngle: frame.tailAngle + 18 * Math.sin(joyProgress * Math.PI * 4),
    earAngle: frame.earAngle - 10 * arc,
  };
}

export function evaluateZodiacFrame(
  zodiacKey: ZodiacKey,
  elapsedSec: number,
  stageWidth: number,
  joyProgress = 0
): ZodiacFrame {
  const cycle = ZODIAC_CYCLE_SECONDS[zodiacKey];
  const safeElapsed = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  const p = (safeElapsed % cycle) / cycle;
  const t = safeElapsed;
  const bgDrift = (safeElapsed * 6.5) % 400;

  let frame: ZodiacFrame;

  switch (zodiacKey) {
    case 'rat': {
      const { frac, speed } = evaluateSegments(p, RAT_SEGMENTS);
      const stride = Math.min(1, speed * 1.15);
      let y = -1.6 * Math.abs(Math.sin(t * 14)) * stride;
      let bodyRotate = -1.8 * Math.sin(t * 14) * stride;
      let bodyScaleX = 1 + 0.04 * stride;
      let bodyScaleY = 1 - 0.03 * stride;
      let headRotate = 0;
      let headY = 0;
      let earAngle = 4 * Math.sin(t * 12) * stride;
      let tailAngle = 10 * Math.sin(t * 10);
      let fxOpacity = 0;
      let fxX = 0;
      let fxY = 0;
      let phase = 'scurry';

      if (p >= 0.18 && p < 0.30) {
        const u = (p - 0.18) / 0.12;
        const env = bellEnvelope(u, 0.22);
        phase = 'freeze_sniff';
        bodyRotate = -11 * env;
        y = -1.2 * env;
        headRotate = (-9 + 5 * Math.sin(u * Math.PI * 5)) * env;
        earAngle = 10 * Math.sin(u * Math.PI * 6) * env;
        tailAngle = -8 * env + 4 * Math.sin(u * Math.PI * 3);
      } else if (p >= 0.50 && p < 0.65) {
        const u = (p - 0.50) / 0.15;
        const env = bellEnvelope(u, 0.18);
        phase = 'nibble_grain';
        bodyRotate = 6 * env;
        headRotate = (13 + 5.5 * Math.sin(u * Math.PI * 8)) * env;
        headY = 1.6 * env;
        earAngle = 6 * Math.sin(u * Math.PI * 6) * env;
        fxOpacity = 0.75 * env;
        fxX = 1.5 * Math.sin(u * Math.PI * 6);
        fxY = -2.5 * u;
      } else if (p >= 0.80 && p < 0.89) {
        const u = (p - 0.80) / 0.09;
        phase = 'hop_scamper';
        y -= 4.5 * parabola(u);
      }

      const legSwing = 26 * Math.sin(t * 18) * stride;
      frame = {
        progress: p,
        x: mapStageX(frac, stageWidth),
        y,
        bodyRotate,
        bodyScaleX,
        bodyScaleY,
        headRotate,
        headY,
        legAAngle: legSwing,
        legBAngle: -legSwing,
        tailAngle,
        earAngle,
        fxOpacity,
        fxX,
        fxY,
        fxScale: 1,
        bgDrift,
        phase,
      };
      break;
    }

    case 'ox': {
      const { frac, speed } = evaluateSegments(p, OX_SEGMENTS);
      const stride = Math.min(1, speed * 1.1);
      const legSwing = 16 * Math.sin(t * 4.8) * stride;
      let bodyRotate = 1.3 * Math.sin(t * 4.8) * stride;
      let y = -1.1 * Math.abs(Math.sin(t * 4.8)) * stride;
      let headRotate = 1.5 * Math.sin(t * 4.8) * stride;
      let headY = 0;
      let tailAngle = 10 * Math.sin(t * 3.5);
      let earAngle = 3 * Math.sin(t * 4.8) * stride;
      let fxOpacity = 0;
      let fxX = 0;
      let fxY = 0;
      let fxScale = 1;
      let phase = 'plod';

      if (p >= 0.34 && p < 0.58) {
        const u = (p - 0.34) / 0.24;
        phase = u < 0.76 ? 'graze' : 'exhale';
        const grazeEnv = u < 0.78 ? bellEnvelope(u / 0.78, 0.2) : 0;
        headRotate = (22 + 3.2 * Math.sin(u * Math.PI * 10)) * grazeEnv;
        headY = 4.2 * grazeEnv;
        bodyRotate = 3.5 * grazeEnv;
        // Swish tail briskly while grazing to shoo flies
        tailAngle = 26 * Math.sin(u * Math.PI * 7) * bellEnvelope(u, 0.14);
        earAngle = 7 * Math.sin(u * Math.PI * 5) * bellEnvelope(u, 0.15);

        if (u >= 0.72) {
          const bu = clamp01((u - 0.72) / 0.28);
          fxOpacity = 0.7 * parabola(bu);
          fxX = 5 * bu;
          fxY = -3 * bu;
          fxScale = 0.75 + 0.5 * bu;
        }
      }

      frame = {
        progress: p,
        x: mapStageX(frac, stageWidth),
        y,
        bodyRotate,
        bodyScaleX: 1,
        bodyScaleY: 1,
        headRotate,
        headY,
        legAAngle: legSwing,
        legBAngle: -legSwing,
        tailAngle,
        earAngle,
        fxOpacity,
        fxX,
        fxY,
        fxScale,
        bgDrift,
        phase,
      };
      break;
    }

    case 'tiger': {
      const { frac, speed } = evaluateSegments(p, TIGER_SEGMENTS);
      const stride = Math.min(1, speed * 1.15);
      let y = -1.6 * Math.abs(Math.sin(t * 7.5)) * stride;
      let bodyRotate = -1.5 * Math.sin(t * 7.5) * stride;
      let bodyScaleX = 1;
      let bodyScaleY = 1;
      let headRotate = 0;
      let headY = 0;
      let legAAngle = 20 * Math.sin(t * 7.5) * stride;
      let legBAngle = -20 * Math.sin(t * 7.5) * stride;
      let tailAngle = 14 * Math.sin(t * 4.2);
      let earAngle = 0;
      let fxOpacity = 0;
      let fxX = 0;
      let fxY = 0;
      let fxScale = 1;
      let phase = 'prowl';

      if (p < 0.28) {
        const u = p / 0.28;
        const env = bellEnvelope(u, 0.16);
        phase = 'stalk';
        y = 2.0 * env - 0.8 * Math.abs(Math.sin(t * 5.2)) * stride;
        bodyScaleY = 1 - 0.07 * env;
        bodyScaleX = 1 + 0.04 * env;
        bodyRotate = 2.5 * env;
        headRotate = 6 * env;
        headY = 1.6 * env;
        legAAngle = 15 * Math.sin(t * 5.2) * stride;
        legBAngle = -15 * Math.sin(t * 5.2) * stride;
        tailAngle = -14 * env + 9 * Math.sin(t * 6.5);
      } else if (p < 0.35) {
        const u = (p - 0.28) / 0.07;
        const env = smoothstep(u);
        phase = 'coil';
        y = 2.4 * env;
        bodyScaleX = 1 - 0.09 * env;
        bodyScaleY = 1 - 0.1 * env;
        bodyRotate = -5 * env;
        headRotate = 8 * env;
        legAAngle = -12 * env;
        legBAngle = 14 * env;
        tailAngle = 22 * Math.sin(u * Math.PI * 3);
      } else if (p < 0.47) {
        const u = (p - 0.35) / 0.12;
        const arc = parabola(u);
        phase = 'pounce';
        y = -11.5 * arc;
        bodyRotate = -16 * (1 - u) + 12 * u;
        bodyScaleX = 1 + 0.11 * arc;
        bodyScaleY = 1 - 0.05 * arc;
        headRotate = -6 * (1 - u) + 5 * u;
        legAAngle = 34 * arc;
        legBAngle = -32 * arc;
        tailAngle = -20 * arc;
        if (u < 0.45) {
          const du = u / 0.45;
          fxOpacity = 0.75 * (1 - du);
          fxX = -8 * du;
          fxY = -2 * du;
          fxScale = 0.7 + 0.6 * du;
        }
      } else if (p >= 0.70 && p < 0.80) {
        const u = (p - 0.70) / 0.10;
        const env = bellEnvelope(u, 0.22);
        phase = 'survey';
        y = 0;
        legAAngle = 0;
        legBAngle = 0;
        bodyRotate = -4 * env;
        headRotate = (-11 + 3 * Math.sin(u * Math.PI * 2)) * env;
        headY = -1.2 * env;
        tailAngle = 18 * Math.sin(u * Math.PI * 2) * env;
        earAngle = -6 * env;
      }

      frame = {
        progress: p,
        x: mapStageX(frac, stageWidth),
        y,
        bodyRotate,
        bodyScaleX,
        bodyScaleY,
        headRotate,
        headY,
        legAAngle,
        legBAngle,
        tailAngle,
        earAngle,
        fxOpacity,
        fxX,
        fxY,
        fxScale,
        bgDrift,
        phase,
      };
      break;
    }

    case 'rabbit': {
      const { frac } = evaluateSegments(p, RABBIT_SEGMENTS);
      let y = 0;
      let bodyRotate = 0;
      let bodyScaleX = 1;
      let bodyScaleY = 1;
      let headRotate = 0;
      let headY = 0;
      let legAAngle = 0;
      let legBAngle = 0;
      let earAngle = 0;
      let fxOpacity = 0;
      let fxX = 0;
      let fxY = 0;
      let fxScale = 1;
      let phase = 'hop';

      const hopWindows: Array<[number, number, number, string]> = [
        [0.0, 0.11, 7.5, 'hop'],
        [0.11, 0.22, 8.2, 'hop'],
        [0.22, 0.33, 7.2, 'hop'],
        [0.51, 0.60, 7.8, 'hop'],
        [0.60, 0.69, 7.4, 'hop'],
        [0.69, 0.80, 12.0, 'binky_hop'],
        [0.80, 0.90, 7.6, 'hop'],
        [0.90, 1.0, 7.2, 'hop'],
      ];

      if (p >= 0.33 && p < 0.51) {
        const u = (p - 0.33) / 0.18;
        const env = bellEnvelope(u, 0.18);
        phase = 'sit_listen';
        bodyRotate = -9 * env;
        bodyScaleY = 1 + 0.05 * env;
        bodyScaleX = 1 - 0.04 * env;
        headRotate = (-7 + 5 * Math.sin(u * Math.PI * 4)) * env;
        headY = -1.2 * env;
        // Ears perk high & twitch alertly
        earAngle = (-14 + 13 * Math.sin(u * Math.PI * 6)) * env;
      } else {
        for (const [s, e, height, label] of hopWindows) {
          if (p >= s && p <= e) {
            const u = clamp01((p - s) / (e - s));
            const arc = parabola(u);
            phase = label;
            y = -height * arc;
            // Takeoff tilt up, landing tilt down
            bodyRotate = -13 * (1 - u) * arc + 10 * u * arc;
            bodyScaleY = 1 + 0.08 * arc - 0.06 * (1 - arc);
            bodyScaleX = 1 + 0.05 * (1 - arc);
            legAAngle = 26 * arc;
            legBAngle = -32 * arc;
            // Ears sweep back gracefully mid-hop
            earAngle = 16 * arc;
            if (label === 'binky_hop') {
              bodyRotate += 9 * Math.sin(u * Math.PI * 2) * arc;
              fxOpacity = 0.8 * arc;
              fxX = -3 * u;
              fxY = -5 * arc;
              fxScale = 0.7 + 0.5 * arc;
            }
            break;
          }
        }
      }

      frame = {
        progress: p,
        x: mapStageX(frac, stageWidth),
        y,
        bodyRotate,
        bodyScaleX,
        bodyScaleY,
        headRotate,
        headY,
        legAAngle,
        legBAngle,
        tailAngle: 8 * Math.sin(t * 7),
        earAngle,
        fxOpacity,
        fxX,
        fxY,
        fxScale,
        bgDrift,
        phase,
      };
      break;
    }

    case 'dragon': {
      // Surging speed modulation: faster on swoops, majestic at cloud crests
      const frac = clamp01(p + 0.025 * Math.sin(p * Math.PI * 4));
      const wavePhase = p * Math.PI * 4 - 0.7;
      const y = -6.8 + 5.2 * Math.sin(wavePhase);
      const slope = Math.cos(wavePhase);
      const bodyRotate = slope * 13.5;
      const undulate = Math.sin(t * 4.5);
      const phase = slope < -0.35 ? 'climb' : slope > 0.35 ? 'dive' : 'soar';

      // Auspicious pearl bobs & orbits playfully ahead of the snout
      const fxX = 3.2 * Math.cos(t * 3.2);
      const fxY = -2.8 * Math.sin(t * 3.2 + 0.7);
      const fxScale = 0.92 + 0.14 * Math.sin(t * 4.0);

      frame = {
        progress: p,
        x: mapStageX(frac, stageWidth),
        y,
        bodyRotate,
        bodyScaleX: 1 + 0.055 * undulate,
        bodyScaleY: 1 - 0.035 * undulate,
        headRotate: -slope * 5 + 4 * Math.sin(t * 3.2),
        headY: -1.1 * Math.sin(t * 4.5),
        legAAngle: 14 * Math.sin(t * 4.5),
        legBAngle: -14 * Math.cos(t * 4.5),
        tailAngle: 18 * Math.sin(t * 4.5 - 1.1),
        earAngle: 14 * Math.sin(t * 6.0),
        fxOpacity: 0.92,
        fxX,
        fxY,
        fxScale,
        bgDrift,
        phase,
      };
      break;
    }

    case 'snake': {
      const { frac, speed } = evaluateSegments(p, SNAKE_SEGMENTS);
      const glide = Math.min(1, speed * 1.15);
      const slitherWave = Math.sin(t * 5.6);
      let y = -0.8 * Math.abs(slitherWave) * glide;
      let bodyRotate = 1.2 * slitherWave * glide;
      let bodyScaleX = 1 + 0.08 * slitherWave * glide;
      let bodyScaleY = 1 - 0.04 * slitherWave * glide;
      let headRotate = -3 * slitherWave * glide;
      let headY = -0.8 * slitherWave * glide;
      let tailAngle = 12 * Math.cos(t * 5.6) * glide;
      let fxOpacity = 0;
      let fxX = 0;
      let fxY = 0;
      let fxScale = 1;
      let phase = 'slither';

      if (p >= 0.36 && p < 0.55) {
        const u = (p - 0.36) / 0.19;
        const env = bellEnvelope(u, 0.18);
        phase = 'raise_flick';
        bodyScaleX = 1 - 0.06 * env;
        headRotate = (-19 + 4.5 * Math.sin(u * Math.PI * 3)) * env;
        headY = -4.2 * env;
        tailAngle = 6 * Math.sin(u * Math.PI * 2) * env;
        // Two brisk forked-tongue flicks while observing
        const flick1 = u > 0.24 && u < 0.42 ? parabola((u - 0.24) / 0.18) : 0;
        const flick2 = u > 0.56 && u < 0.74 ? parabola((u - 0.56) / 0.18) : 0;
        const flick = Math.max(flick1, flick2);
        fxOpacity = 0.95 * flick;
        fxX = 3.2 * flick;
        fxY = -0.4 * flick;
        fxScale = 0.7 + 0.45 * flick;
      }

      frame = {
        progress: p,
        x: mapStageX(frac, stageWidth),
        y,
        bodyRotate,
        bodyScaleX,
        bodyScaleY,
        headRotate,
        headY,
        legAAngle: slitherWave * 10 * glide,
        legBAngle: -slitherWave * 10 * glide,
        tailAngle,
        earAngle: 0,
        fxOpacity,
        fxX,
        fxY,
        fxScale,
        bgDrift,
        phase,
      };
      break;
    }

    case 'horse': {
      const { frac, speed } = evaluateSegments(p, HORSE_SEGMENTS);
      const gallop = Math.min(1, speed * 1.15);
      const beat = Math.sin(t * 9.5);
      let y = -4.2 * Math.abs(beat) * gallop;
      let bodyRotate = (-4.8 * beat - 1.2) * gallop;
      let bodyScaleX = 1 + 0.04 * gallop;
      let headRotate = (5 * Math.cos(t * 9.5) - 2) * gallop;
      let headY = 0;
      let legAAngle = 30 * beat * gallop;
      let legBAngle = -28 * Math.sin(t * 9.5 + 0.55) * gallop;
      let tailAngle = (16 * Math.sin(t * 9.5 - 0.6) - 10) * gallop;
      let earAngle = 12 * Math.sin(t * 11) * gallop;
      let fxOpacity = 0;
      let fxX = 0;
      let fxY = 0;
      let fxScale = 1;
      let phase = 'gallop';

      if (p >= 0.42 && p < 0.56) {
        const u = (p - 0.42) / 0.14;
        const env = bellEnvelope(u, 0.22);
        phase = 'head_toss';
        y = -0.6 * env;
        bodyRotate = -5 * env;
        headRotate = (-17 + 7 * Math.sin(u * Math.PI * 3)) * env;
        headY = -1.8 * env;
        legAAngle = 4 * Math.sin(u * Math.PI * 2) * (1 - env);
        legBAngle = -4 * Math.sin(u * Math.PI * 2) * (1 - env);
        tailAngle = 18 * Math.sin(u * Math.PI * 3) * env;
        earAngle = -8 * env;
      } else if (gallop > 0.35) {
        const puff = (t * 2.6) % 1;
        fxOpacity = 0.65 * (1 - puff) * gallop;
        fxX = -10 * puff;
        fxY = -3.2 * puff;
        fxScale = 0.65 + 0.65 * puff;
      }

      frame = {
        progress: p,
        x: mapStageX(frac, stageWidth),
        y,
        bodyRotate,
        bodyScaleX,
        bodyScaleY: 1,
        headRotate,
        headY,
        legAAngle,
        legBAngle,
        tailAngle,
        earAngle,
        fxOpacity,
        fxX,
        fxY,
        fxScale,
        bgDrift,
        phase,
      };
      break;
    }

    case 'goat': {
      const { frac, speed } = evaluateSegments(p, GOAT_SEGMENTS);
      const stride = Math.min(1, speed * 1.15);
      let y = -1.6 * Math.abs(Math.sin(t * 7.2)) * stride;
      let bodyRotate = 1.6 * Math.sin(t * 7.2) * stride;
      let headRotate = 0;
      let headY = 0;
      let legAAngle = 18 * Math.sin(t * 7.2) * stride;
      let legBAngle = -18 * Math.sin(t * 7.2) * stride;
      let tailAngle = 12 * Math.sin(t * 8);
      let earAngle = 6 * Math.sin(t * 6.5);
      let fxOpacity = 0;
      let fxX = 0;
      let fxY = 0;
      let fxScale = 1;
      let phase = 'meander';

      if (p >= 0.26 && p < 0.39) {
        const u = (p - 0.26) / 0.13;
        phase = 'skip';
        const sub = (u * 2) % 1;
        const arc = parabola(sub);
        y = -6.8 * arc;
        bodyRotate = -10 * (1 - sub) * arc + 8 * sub * arc;
        legAAngle = 25 * arc;
        legBAngle = -25 * arc;
        tailAngle = 24 * Math.sin(u * Math.PI * 6);
      } else if (p >= 0.39 && p < 0.61) {
        const u = (p - 0.39) / 0.22;
        const env = bellEnvelope(u, 0.18);
        phase = 'nibble_grass';
        y = 0;
        legAAngle = 0;
        legBAngle = 0;
        bodyRotate = 4.5 * env;
        headRotate = (21 + 4 * Math.sin(u * Math.PI * 10)) * env;
        headY = 3.8 * env;
        earAngle = 12 * Math.sin(u * Math.PI * 6) * env;
        tailAngle = 22 * Math.sin(u * Math.PI * 8) * env;
        // Soft floating dandelion fluff drifting upward
        fxOpacity = 0.65 * bellEnvelope(u, 0.22);
        fxX = 5 * Math.sin(u * Math.PI * 2);
        fxY = -7 * u;
        fxScale = 0.8 + 0.3 * u;
      }

      frame = {
        progress: p,
        x: mapStageX(frac, stageWidth),
        y,
        bodyRotate,
        bodyScaleX: 1,
        bodyScaleY: 1,
        headRotate,
        headY,
        legAAngle,
        legBAngle,
        tailAngle,
        earAngle,
        fxOpacity,
        fxX,
        fxY,
        fxScale,
        bgDrift,
        phase,
      };
      break;
    }

    case 'monkey': {
      const { frac, speed } = evaluateSegments(p, MONKEY_SEGMENTS);
      const stride = Math.min(1, speed * 1.1);
      let y = -2.8 * Math.abs(Math.sin(t * 10)) * stride;
      let bodyRotate = -3 * Math.sin(t * 10) * stride;
      let bodyScaleX = 1;
      let bodyScaleY = 1;
      let headRotate = 0;
      let headY = 0;
      let legAAngle = 24 * Math.sin(t * 10) * stride;
      let legBAngle = -24 * Math.sin(t * 10) * stride;
      let tailAngle = 16 * Math.sin(t * 7);
      let earAngle = 0;
      let fxOpacity = 0;
      let fxX = 0;
      let fxY = 0;
      let fxScale = 1;
      let phase = 'bound';

      if (p >= 0.22 && p < 0.39) {
        const u = (p - 0.22) / 0.17;
        const arc = parabola(u);
        phase = 'somersault';
        y = -12.5 * arc;
        bodyRotate = 360 * smoothstep(u);
        bodyScaleX = 1 - 0.08 * arc;
        bodyScaleY = 1 - 0.06 * arc;
        legAAngle = 28 * arc;
        legBAngle = -24 * arc;
        tailAngle = -28 * arc;
        fxOpacity = 0.7 * arc;
        fxX = -5 * u;
        fxY = -3 * arc;
        fxScale = 0.75 + 0.4 * arc;
      } else if (p >= 0.39 && p < 0.56) {
        const u = (p - 0.39) / 0.17;
        const env = bellEnvelope(u, 0.18);
        phase = 'curious_pause';
        y = 0.8 * env;
        legAAngle = 0;
        legBAngle = 0;
        bodyRotate = -6 * env;
        headRotate = 14 * Math.sin(u * Math.PI * 3) * env;
        earAngle = 14 * Math.sin(u * Math.PI * 4) * env;
        tailAngle = 24 * Math.sin(u * Math.PI * 3) * env;
      } else if (p >= 0.56) {
        // 3 playful leaping bounds offstage
        const u = (p - 0.56) / 0.44;
        const sub = (u * 3) % 1;
        const arc = parabola(sub);
        phase = 'playful_sprint';
        y = -7.8 * arc;
        bodyRotate = -10 * (1 - sub) * arc + 8 * sub * arc;
        legAAngle = 28 * arc;
        legBAngle = -28 * arc;
      }

      frame = {
        progress: p,
        x: mapStageX(frac, stageWidth),
        y,
        bodyRotate,
        bodyScaleX,
        bodyScaleY,
        headRotate,
        headY,
        legAAngle,
        legBAngle,
        tailAngle,
        earAngle,
        fxOpacity,
        fxX,
        fxY,
        fxScale,
        bgDrift,
        phase,
      };
      break;
    }

    case 'rooster': {
      const { frac, speed } = evaluateSegments(p, ROOSTER_SEGMENTS);
      const stride = Math.min(1, speed * 1.15);
      const stepWave = Math.sin(t * 7.8);
      let y = -1.5 * Math.abs(stepWave) * stride;
      let bodyRotate = -2.2 * stepWave * stride;
      let bodyScaleY = 1;
      // Characteristic avian head-bob synced with each step
      let headRotate = 8 * Math.sin(t * 7.8 + 0.6) * stride;
      let headY = 0;
      let legAAngle = 20 * stepWave * stride;
      let legBAngle = -20 * stepWave * stride;
      let tailAngle = 8 * Math.sin(t * 6);
      let earAngle = 4 * Math.sin(t * 7.8) * stride; // wing flutter
      let fxOpacity = 0;
      let fxX = 0;
      let fxY = 0;
      let fxScale = 1;
      let phase = 'strut';

      if (p >= 0.23 && p < 0.38) {
        const u = (p - 0.23) / 0.15;
        phase = 'peck';
        legAAngle = 0;
        legBAngle = 0;
        // Two brisk downward pecks
        const p1 = u > 0.08 && u < 0.44 ? parabola((u - 0.08) / 0.36) : 0;
        const p2 = u > 0.52 && u < 0.88 ? parabola((u - 0.52) / 0.36) : 0;
        const peck = Math.max(p1, p2);
        bodyRotate = 19 * peck;
        headRotate = 25 * peck;
        headY = 4.5 * peck;
        tailAngle = -14 * peck;
      } else if (p >= 0.56 && p < 0.74) {
        const u = (p - 0.56) / 0.18;
        const env = bellEnvelope(u, 0.18);
        phase = 'crow';
        legAAngle = 0;
        legBAngle = 0;
        bodyRotate = -8 * env;
        bodyScaleY = 1 + 0.06 * env;
        headRotate = -21 * env;
        headY = -2.2 * env;
        // Wing flaps enthusiastically before/during crow
        earAngle = -26 * Math.abs(Math.sin(u * Math.PI * 5)) * env;
        tailAngle = 14 * env;
        // Radiating morning crow sound arcs from beak
        const wave = (u * 2.2) % 1;
        fxOpacity = 0.85 * parabola(wave) * env;
        fxX = 4.5 * wave;
        fxY = -2.2 * wave;
        fxScale = 0.65 + 0.75 * wave;
      }

      frame = {
        progress: p,
        x: mapStageX(frac, stageWidth),
        y,
        bodyRotate,
        bodyScaleX: 1,
        bodyScaleY,
        headRotate,
        headY,
        legAAngle,
        legBAngle,
        tailAngle,
        earAngle,
        fxOpacity,
        fxX,
        fxY,
        fxScale,
        bgDrift,
        phase,
      };
      break;
    }

    case 'dog': {
      const { frac, speed } = evaluateSegments(p, DOG_SEGMENTS);
      const stride = Math.min(1, speed * 1.15);
      const trot = Math.sin(t * 9.5);
      let y = -2.2 * Math.abs(trot) * stride;
      let bodyRotate = -2.2 * trot * stride;
      let headRotate = 0;
      let headY = 0;
      let legAAngle = 22 * trot * stride;
      let legBAngle = -22 * trot * stride;
      let tailAngle = 22 * Math.sin(t * 13.5);
      let earAngle = 6 * Math.sin(t * 9.5) * stride;
      let fxOpacity = 0;
      let fxX = 0;
      let fxY = 0;
      let fxScale = 1;
      let phase = 'trot';

      if (p >= 0.25 && p < 0.39) {
        const u = (p - 0.25) / 0.14;
        const env = bellEnvelope(u, 0.2);
        phase = 'sniff_trail';
        legAAngle = 0;
        legBAngle = 0;
        bodyRotate = 6 * env;
        headRotate = (20 + 4 * Math.sin(u * Math.PI * 7)) * env;
        headY = 3.5 * env;
        earAngle = 10 * env;
        tailAngle = 16 * Math.sin(t * 10);
      } else if (p >= 0.39 && p < 0.67) {
        const u = (p - 0.39) / 0.28;
        const sub = (u * 2) % 1;
        const arc = parabola(sub);
        phase = 'chase_butterfly';
        y = -8.2 * arc;
        bodyRotate = -11 * (1 - sub) * arc + 8 * sub * arc;
        headRotate = -10 * bellEnvelope(u, 0.15);
        legAAngle = 28 * arc;
        legBAngle = -28 * arc;
        tailAngle = 28 * Math.sin(t * 16);
        earAngle = -10 * arc;
        // Fluttering butterfly drifting playfully ahead of dog's nose
        fxOpacity = 0.88 * bellEnvelope(u, 0.14);
        fxX = 5 + 3.5 * Math.sin(u * Math.PI * 4);
        fxY = -8 - 4.5 * Math.sin(u * Math.PI * 5);
        fxScale = 0.88 + 0.18 * Math.sin(t * 18);
      } else if (p >= 0.67 && p < 0.77) {
        const u = (p - 0.67) / 0.10;
        const env = bellEnvelope(u, 0.2);
        phase = 'happy_wag';
        legAAngle = 0;
        legBAngle = 0;
        bodyRotate = -4 * env;
        headRotate = -8 * env;
        tailAngle = 32 * Math.sin(u * Math.PI * 8) * env;
        // Butterfly drifts gently away upward
        fxOpacity = 0.7 * (1 - u);
        fxX = 9 + 6 * u;
        fxY = -11 - 6 * u;
        fxScale = 0.85;
      }

      frame = {
        progress: p,
        x: mapStageX(frac, stageWidth),
        y,
        bodyRotate,
        bodyScaleX: 1,
        bodyScaleY: 1,
        headRotate,
        headY,
        legAAngle,
        legBAngle,
        tailAngle,
        earAngle,
        fxOpacity,
        fxX,
        fxY,
        fxScale,
        bgDrift,
        phase,
      };
      break;
    }

    case 'pig': {
      const { frac, speed } = evaluateSegments(p, PIG_SEGMENTS);
      const stride = Math.min(1, speed * 1.15);
      const waddle = Math.sin(t * 7.2);
      let y = -1.6 * Math.abs(waddle) * stride;
      let bodyRotate = 2.6 * waddle * stride;
      let bodyScaleY = 1;
      let headRotate = 1.5 * waddle * stride;
      let headY = 0;
      let legAAngle = 17 * waddle * stride;
      let legBAngle = -17 * waddle * stride;
      let tailAngle = 12 * Math.sin(t * 8);
      let earAngle = 12 * Math.abs(waddle) * stride;
      let fxOpacity = 0;
      let fxX = 0;
      let fxY = 0;
      let fxScale = 1;
      let phase = 'waddle';

      if (p >= 0.32 && p < 0.50) {
        const u = (p - 0.32) / 0.18;
        const env = bellEnvelope(u, 0.18);
        phase = 'root_snuffle';
        legAAngle = 0;
        legBAngle = 0;
        bodyRotate = 5.5 * env;
        // Double rooting/snuffling dip
        const rootWave = Math.sin(u * Math.PI * 4);
        headRotate = (16 + 5 * rootWave) * env;
        headY = (2.8 + 0.9 * rootWave) * env;
        earAngle = (14 + 6 * rootWave) * env;
        tailAngle = 18 * Math.sin(u * Math.PI * 6) * env;
        fxOpacity = 0.72 * env;
        fxX = 2.5 * Math.sin(u * Math.PI * 4);
        fxY = -3.2 * u;
      } else if (p >= 0.50 && p < 0.63) {
        const u = (p - 0.50) / 0.13;
        const env = bellEnvelope(u, 0.22);
        phase = 'content_rest';
        legAAngle = 0;
        legBAngle = 0;
        bodyScaleY = 1 + 0.04 * Math.sin(u * Math.PI * 3) * env;
        bodyRotate = 2 * Math.sin(u * Math.PI * 2) * env;
        tailAngle = 28 * Math.sin(u * Math.PI * 6) * env;
        earAngle = -6 * env;
      }

      frame = {
        progress: p,
        x: mapStageX(frac, stageWidth),
        y,
        bodyRotate,
        bodyScaleX: 1,
        bodyScaleY,
        headRotate,
        headY,
        legAAngle,
        legBAngle,
        tailAngle,
        earAngle,
        fxOpacity,
        fxX,
        fxY,
        fxScale,
        bgDrift,
        phase,
      };
      break;
    }
  }

  return applyJoyOverlay(frame, joyProgress);
}
