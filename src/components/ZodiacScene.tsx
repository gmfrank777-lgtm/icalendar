import { useEffect, useRef } from 'react';
import type { ZodiacInfo, ZodiacKey } from '../data/lunarCalendar';
import {
  ZODIAC_CYCLE_SECONDS,
  ZODIAC_INITIAL_PHASE,
  evaluateZodiacFrame,
  type ZodiacFrame,
} from '../utils/zodiacChoreography';

interface ZodiacSceneProps {
  zodiac: ZodiacInfo;
}

interface PivotSpec {
  body: [number, number];
  head: [number, number];
  tail: [number, number];
  ear: [number, number];
  fx: [number, number];
  legFL?: [number, number];
  legFR?: [number, number];
  legBL?: [number, number];
  legBR?: [number, number];
}

const RIG_PIVOTS: Record<ZodiacKey, PivotSpec> = {
  rat: {
    body: [42, 34],
    head: [52, 31],
    tail: [26, 35],
    ear: [52, 26],
    fx: [66, 33],
    legFL: [49, 36],
    legFR: [45, 36],
    legBL: [31, 36],
    legBR: [35, 36],
  },
  ox: {
    body: [40, 30],
    head: [53, 21],
    tail: [18, 22],
    ear: [55, 19],
    fx: [71, 26],
    legFL: [49, 31],
    legFR: [45, 31],
    legBL: [24, 31],
    legBR: [28, 31],
  },
  tiger: {
    body: [40, 30],
    head: [53, 22],
    tail: [19, 25],
    ear: [55, 18],
    fx: [15, 41],
    legFL: [49, 30],
    legFR: [45, 30],
    legBL: [24, 30],
    legBR: [28, 30],
  },
  rabbit: {
    body: [40, 32],
    head: [50, 26],
    tail: [21, 32],
    ear: [51, 21],
    fx: [24, 22],
    legFL: [48, 34],
    legBL: [29, 35],
  },
  dragon: {
    body: [40, 24],
    head: [57, 21],
    tail: [16, 25],
    ear: [57, 18],
    fx: [74, 18],
    legFL: [47, 26],
    legBL: [28, 28],
  },
  snake: {
    body: [40, 35],
    head: [55, 31],
    tail: [16, 36],
    ear: [55, 31],
    fx: [66, 31.5],
  },
  horse: {
    body: [40, 28],
    head: [51, 21],
    tail: [20, 22],
    ear: [53, 14],
    fx: [12, 40],
    legFL: [48, 29],
    legFR: [44, 29],
    legBL: [24, 29],
    legBR: [28, 29],
  },
  goat: {
    body: [40, 30],
    head: [51, 23],
    tail: [21, 25],
    ear: [53, 21],
    fx: [64, 29],
    legFL: [47, 32],
    legFR: [43, 32],
    legBL: [26, 32],
    legBR: [30, 32],
  },
  monkey: {
    body: [40, 28],
    head: [49, 20],
    tail: [25, 29],
    ear: [46, 19],
    fx: [22, 18],
    legFL: [47, 29],
    legFR: [43, 29],
    legBL: [29, 31],
    legBR: [33, 31],
  },
  rooster: {
    body: [40, 28],
    head: [48, 21],
    tail: [25, 24],
    ear: [38, 25],
    fx: [64, 17.5],
    legFL: [41, 33],
    legBL: [36, 33],
  },
  dog: {
    body: [40, 30],
    head: [51, 22],
    tail: [21, 24],
    ear: [52, 17],
    fx: [68.8, 22.5],
    legFL: [47, 31],
    legFR: [43, 31],
    legBL: [25, 31],
    legBR: [29, 31],
  },
  pig: {
    body: [40, 31],
    head: [53, 26],
    tail: [20, 27],
    ear: [52, 21],
    fx: [68, 29],
    legFL: [48, 34],
    legFR: [44, 34],
    legBL: [28, 34],
    legBR: [32, 34],
  },
};

interface RigRefs {
  body: React.RefObject<SVGGElement | null>;
  head: React.RefObject<SVGGElement | null>;
  tail: React.RefObject<SVGGElement | null>;
  ear: React.RefObject<SVGGElement | null>;
  legFL: React.RefObject<SVGGElement | null>;
  legFR: React.RefObject<SVGGElement | null>;
  legBL: React.RefObject<SVGGElement | null>;
  legBR: React.RefObject<SVGGElement | null>;
  fx: React.RefObject<SVGGElement | null>;
}

function HabitatAccents({ zodiacKey }: { zodiacKey: ZodiacKey }) {
  const strokeMain = 'var(--color-light-primary)';
  const strokeAccent = 'var(--color-light-primary-container)';

  switch (zodiacKey) {
    case 'dragon':
      return (
        <g fill="none" stroke={strokeMain} strokeLinecap="round" opacity="0.16">
          {/* Minimalist Chinese auspicious clouds (xiangyun), clear of corner watermarks */}
          <path d="M108 17 C114 17 116 12 122 13 C125 9 132 10 134 14 C139 14 141 18 136 19 L110 19" strokeWidth="1.05" />
          <path d="M236 22 C242 22 244 17 250 18 C254 14 261 15 263 19 C268 19 270 23 264 24 L238 24" strokeWidth="1.0" />
          <path d="M368 15 C374 15 376 10 383 11 C386 7 394 8 396 12 C401 12 403 16 397 17 L370 17" strokeWidth="1.05" />
        </g>
      );

    case 'rabbit':
      return (
        <g opacity="0.18">
          {/* Delicate crescent moon & subtle starlight clear of right watermark */}
          <path
            d="M446 11 A5.5 5.5 0 1 0 452 18 A4.2 4.2 0 1 1 446 11 Z"
            fill={strokeAccent}
          />
          <circle cx="428" cy="12" r="0.95" fill={strokeMain} />
          <circle cx="414" cy="17" r="0.7" fill={strokeAccent} />
          {/* Tender clover tufts along the meadow */}
          {[76, 188, 314, 428].map((cx) => (
            <g key={cx} transform={`translate(${cx} 42)`} stroke={strokeMain} fill="none" strokeWidth="0.9">
              <path d="M0 3 Q-2 -2 -4 -4 M0 3 Q0 -3 1 -6 M0 3 Q3 -2 5 -3" strokeLinecap="round" />
              <circle cx="-4.2" cy="-4.3" r="1.2" fill={strokeMain} opacity="0.6" />
              <circle cx="1.1" cy="-6.3" r="1.2" fill={strokeAccent} opacity="0.6" />
            </g>
          ))}
        </g>
      );

    case 'snake':
      return (
        <g fill="none" stroke={strokeMain} strokeLinecap="round" opacity="0.18">
          {/* Slender swaying ink-wash reed & bamboo grass */}
          {[48, 126, 218, 294, 386, 472].map((x, idx) => (
            <g key={x} transform={`translate(${x} 46)`}>
              <path d="M0 0 Q-3 -10 -7 -16" strokeWidth="1.05" />
              <path d="M3 0 Q4 -12 9 -20" strokeWidth="1.15" opacity={idx % 2 === 0 ? '0.9' : '0.65'} />
              <path d="M6 0 Q9 -8 13 -12" strokeWidth="0.9" />
            </g>
          ))}
        </g>
      );

    case 'rat':
      return (
        <g fill="none" stroke={strokeMain} strokeLinecap="round" opacity="0.18">
          {/* Nodding wheat / millet stalks near the foraging stops */}
          {[132, 144, 302, 314, 444].map((x) => (
            <g key={x} transform={`translate(${x} 46)`}>
              <path d="M0 0 Q2 -10 8 -14" strokeWidth="1" />
              <ellipse cx="9" cy="-14.5" rx="2.8" ry="1.3" transform="rotate(-18 9 -14.5)" fill={strokeAccent} stroke="none" opacity="0.7" />
              <ellipse cx="6.2" cy="-12.2" rx="2.2" ry="1.1" transform="rotate(-28 6.2 -12.2)" fill={strokeMain} stroke="none" opacity="0.6" />
            </g>
          ))}
        </g>
      );

    case 'tiger':
      return (
        <g opacity="0.14">
          {/* Distant misty mountain pine silhouettes */}
          {[68, 248, 430].map((x) => (
            <g key={x} transform={`translate(${x} 38)`} fill={strokeMain}>
              <path d="M0 -18 L-6 -9 L-2 -9 L-8 -1 L8 -1 L2 -9 L6 -9 Z" opacity="0.6" />
              <rect x="-0.8" y="-1" width="1.6" height="6" />
            </g>
          ))}
        </g>
      );

    case 'monkey':
      return (
        <g fill="none" stroke={strokeMain} strokeLinecap="round" opacity="0.16">
          {/* Delicate overhanging willow / vine wisps clear of corner watermarks */}
          {[120, 214, 312, 408].map((x, idx) => (
            <g key={x} transform={`translate(${x} 0)`}>
              <path d={`M0 0 Q${idx % 2 === 0 ? 5 : -4} 8 ${idx % 2 === 0 ? 2 : -2} 15`} strokeWidth="0.95" />
              <ellipse cx={idx % 2 === 0 ? 3.5 : -2.5} cy="11" rx="2.4" ry="0.9" transform="rotate(32)" fill={strokeMain} stroke="none" opacity="0.55" />
              <ellipse cx={idx % 2 === 0 ? 1 : -1} cy="15.5" rx="2.2" ry="0.85" transform="rotate(-25)" fill={strokeAccent} stroke="none" opacity="0.55" />
            </g>
          ))}
        </g>
      );

    case 'rooster':
      return (
        <g opacity="0.15">
          {/* Soft dawn sun halo on the horizon + scattered tiny grain */}
          <circle cx="448" cy="27" r="12" fill={strokeAccent} opacity="0.2" />
          <circle cx="448" cy="27" r="6" fill={strokeAccent} opacity="0.28" />
          {[148, 154, 161, 315, 322].map((x) => (
            <circle key={x} cx={x} cy="43.5" r="1" fill={strokeMain} opacity="0.7" />
          ))}
        </g>
      );

    case 'horse':
      return (
        <g fill="none" stroke={strokeMain} strokeLinecap="round" opacity="0.14">
          {/* Gossamer steppe breeze lines clear of corner watermarks + low grass blades */}
          <path d="M126 17 Q172 14 218 17" strokeWidth="0.85" />
          <path d="M312 14 Q360 11 408 14" strokeWidth="0.85" />
          {[88, 224, 356, 468].map((x) => (
            <path key={x} d={`M${x} 46 Q${x + 3} 40 ${x + 7} 38 M${x + 4} 46 Q${x + 6} 42 ${x + 10} 41`} strokeWidth="0.9" />
          ))}
        </g>
      );

    default:
      // ox, goat, dog, pig: soft meadow grass tufts & tiny blossoms
      return (
        <g fill="none" stroke={strokeMain} strokeLinecap="round" opacity="0.17">
          {[64, 174, 246, 358, 456].map((x, idx) => (
            <g key={x} transform={`translate(${x} 46)`}>
              <path d="M0 0 Q-2 -6 -5 -9 M2 0 Q3 -8 5 -11 M4 0 Q7 -5 10 -7" strokeWidth="0.95" />
              {idx % 2 === 1 && (
                <circle cx="5.2" cy="-11.6" r="1.2" fill={strokeAccent} stroke="none" opacity="0.65" />
              )}
            </g>
          ))}
        </g>
      );
  }
}

function ZodiacCreatureSvg({
  zodiacKey,
  rig,
}: {
  zodiacKey: ZodiacKey;
  rig: RigRefs;
}) {
  const eyeCut = 'var(--color-light-surface-container-lowest)';
  const accent = 'var(--color-light-primary-container)';

  switch (zodiacKey) {
    case 'horse':
      return (
        <svg viewBox="0 0 80 48" className="w-[58px] h-[35px] overflow-visible" aria-hidden="true">
          {/* Hoof dust puffs */}
          <g ref={rig.fx} opacity="0">
            <circle cx="16" cy="41" r="2.2" fill="currentColor" opacity="0.4" />
            <circle cx="10" cy="39" r="1.6" fill="currentColor" opacity="0.3" />
            <circle cx="5" cy="41.5" r="1.1" fill={accent} opacity="0.32" />
          </g>
          <g ref={rig.body}>
            {/* Flowing multi-strand equine tail */}
            <g ref={rig.tail}>
              <path
                d="M20 22 C13 20 8 24 5 31 C9 30 13 28 16 26 C12 29 10 33 8 36 C13 33 18 28 21 25 Z"
                fill="currentColor"
                fillOpacity="0.72"
              />
            </g>
            {/* Far legs (jointed knees & hooves) */}
            <g ref={rig.legBR}>
              <path d="M27 28 L24 36 L22 44 L24.6 44 L27 36.5 L30.2 29 Z" fill="currentColor" fillOpacity="0.58" />
            </g>
            <g ref={rig.legFR}>
              <path d="M43 28 L46 36 L49 44 L51.4 43.4 L48.8 35.5 L46.2 28 Z" fill="currentColor" fillOpacity="0.58" />
            </g>
            {/* Athletic equine torso & hindquarters */}
            <path
              d="M20 25 C20 19.5 26 17.5 34 18.5 C40 19 46 18.5 50 20.5 C51.5 23.5 50 28.5 46 30.5 C39 32 28 32 21.5 29.5 C19.5 28.5 19.5 27 20 25 Z"
              fill="currentColor"
            />
            {/* Subtle musculature / flank highlight */}
            <path
              d="M24 23 C29 21 38 21.5 45 23.5"
              fill="none"
              stroke={eyeCut}
              strokeWidth="1.1"
              strokeLinecap="round"
              opacity="0.28"
            />
            {/* Near legs */}
            <g ref={rig.legBL}>
              <path d="M23 28 L20 36 L22.5 44.5 L25.2 44.2 L23.5 36.5 L26.8 29 Z" fill="currentColor" fillOpacity="0.92" />
            </g>
            <g ref={rig.legFL}>
              <path d="M47 28 L45 36.5 L42.5 44.5 L45 44.8 L47.8 36.8 L50.2 28.5 Z" fill="currentColor" fillOpacity="0.92" />
            </g>
            {/* Arched neck, head, pricked ears & flowing mane */}
            <g ref={rig.head}>
              <g ref={rig.ear}>
                <path
                  d="M54 11 C49 12.5 45.5 15.5 43.5 19 C46.8 18 49.5 16.5 52 14.5 C49.5 17 47.5 19 46 21 C49.5 19.5 52.5 17 55 14 Z"
                  fill={accent}
                  fillOpacity="0.72"
                />
              </g>
              <path
                d="M46 21 C49 16 52 11.5 56 8 L58 4.2 L60.2 7.5 L62.2 5.2 L62.5 8.8 C65.8 9.8 68.2 13 68.5 15.8 C67.2 17.5 64 18 61.5 16.8 L58.2 16.4 C56.8 20.5 54 24.5 50 26.5 Z"
                fill="currentColor"
              />
              <circle cx="62.2" cy="11.5" r="1.1" fill={eyeCut} />
              <circle cx="66.2" cy="15.2" r="0.65" fill={eyeCut} opacity="0.65" />
            </g>
          </g>
        </svg>
      );

    case 'rat':
      return (
        <svg viewBox="0 0 80 48" className="w-[54px] h-[33px] overflow-visible" aria-hidden="true">
          {/* Grain nibbling sparkle */}
          <g ref={rig.fx} opacity="0">
            <circle cx="65" cy="34" r="1.2" fill={accent} />
            <circle cx="68" cy="31" r="0.9" fill="currentColor" opacity="0.75" />
          </g>
          <g ref={rig.body}>
            {/* Slender S-curved tapering whip tail */}
            <g ref={rig.tail}>
              <path
                d="M27 35 C19 37 15 30 9 33 C6 34.5 5 32.5 6.5 31"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                opacity="0.75"
              />
            </g>
            {/* Far paws */}
            <g ref={rig.legBR}>
              <path d="M34 36 L32 42 L35.5 42.5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" opacity="0.58" />
            </g>
            <g ref={rig.legFR}>
              <path d="M45 36 L47 41.8 L50 42" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" opacity="0.58" />
            </g>
            {/* Plump arched mouse back & haunch */}
            <path
              d="M25 35 C24.5 27.5 31 23 40 23.5 C46.5 24 51.5 27 54 31.5 C52 36.5 44 38.5 34.5 38 C29 37.8 25.5 37 25 35 Z"
              fill="currentColor"
            />
            <path
              d="M30 31.5 C34 29 41 29 47 31.5"
              fill="none"
              stroke={eyeCut}
              strokeWidth="1"
              strokeLinecap="round"
              opacity="0.24"
            />
            {/* Near paws */}
            <g ref={rig.legBL}>
              <path d="M30 35.5 L28 42.2 L32.2 42.6" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
            </g>
            <g ref={rig.legFL}>
              <path d="M48 35.5 L50.5 41.8 L53.8 42" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </g>
            {/* Pointed snout, twin large rounded ears & fine whiskers */}
            <g ref={rig.head}>
              <g ref={rig.ear}>
                <ellipse cx="48.5" cy="23" rx="4.4" ry="5.2" transform="rotate(-16 48.5 23)" fill="currentColor" fillOpacity="0.68" />
                <ellipse cx="52.2" cy="24" rx="4.8" ry="5.4" transform="rotate(-6 52.2 24)" fill="currentColor" />
                <ellipse cx="52.4" cy="24.2" rx="2.6" ry="3.1" transform="rotate(-6 52.4 24.2)" fill={accent} fillOpacity="0.55" />
              </g>
              <path
                d="M49 27.5 C55 27 61.5 30 64.5 33.2 C61.5 35.8 55 36.8 49.5 35.5 Z"
                fill="currentColor"
              />
              {/* Fine whiskers */}
              <path
                d="M61 33.5 L67.5 31.5 M61.5 34.5 L68 34.5 M61 35.5 L66.8 37"
                stroke="currentColor"
                strokeWidth="0.75"
                strokeLinecap="round"
                opacity="0.65"
              />
              <circle cx="64.5" cy="33.2" r="1.15" fill={accent} />
              <circle cx="57.6" cy="31.2" r="1.15" fill={eyeCut} />
            </g>
          </g>
        </svg>
      );

    case 'ox':
      return (
        <svg viewBox="0 0 80 48" className="w-[58px] h-[35px] overflow-visible" aria-hidden="true">
          {/* Peaceful exhale breath wisp */}
          <g ref={rig.fx} opacity="0">
            <path
              d="M67 27 C70 25.5 72 26.5 74 25 C75.5 24 76 22.5 74.5 22"
              fill="none"
              stroke={accent}
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.65"
            />
            <circle cx="71" cy="28.5" r="1.1" fill={accent} opacity="0.45" />
          </g>
          <g ref={rig.body}>
            {/* Tufted switch tail */}
            <g ref={rig.tail}>
              <path
                d="M19 22 C13 24 12 30 10.5 34.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                opacity="0.8"
              />
              <ellipse cx="10" cy="36" rx="2.1" ry="3.2" transform="rotate(14 10 36)" fill={accent} fillOpacity="0.75" />
            </g>
            {/* Far sturdy cloven legs */}
            <g ref={rig.legBR}>
              <path d="M27 30 L26.5 38 L27.5 44.5 L30.6 44.5 L30.5 37.5 L31.2 30 Z" fill="currentColor" fillOpacity="0.58" />
            </g>
            <g ref={rig.legFR}>
              <path d="M44 30 L44.5 38 L45.5 44.5 L48.6 44.5 L48.2 37.5 L48 30 Z" fill="currentColor" fillOpacity="0.58" />
            </g>
            {/* Broad muscular bull torso with shoulder hump */}
            <path
              d="M18 24 C18 17.5 25 15.5 35 15.8 C41 14 47.5 14 52 17.5 C54.5 20 55 27 52 31.5 C46 33.5 28 33.5 21 31.5 C18 30 18 27 18 24 Z"
              fill="currentColor"
            />
            <path
              d="M23 22 C30 20 40 20 48 21.5"
              fill="none"
              stroke={eyeCut}
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.22"
            />
            {/* Near legs */}
            <g ref={rig.legBL}>
              <path d="M22.5 30 L21.8 38 L22.6 44.5 L26 44.5 L26 37.8 L27 30 Z" fill="currentColor" />
            </g>
            <g ref={rig.legFL}>
              <path d="M47.5 30 L47.5 38 L48.6 44.5 L51.8 44.5 L51.6 37.8 L51.8 30 Z" fill="currentColor" />
            </g>
            {/* Ox head, curved twin lyre horns, ear & nose ring */}
            <g ref={rig.head}>
              {/* Twin curved horns */}
              <path
                d="M55 16.5 C54 11 58 8 61.5 9.2 C59.2 11 58 13.2 58 16 Z"
                fill={accent}
                fillOpacity="0.82"
              />
              <path
                d="M58.5 16.8 C59.5 11.8 63.5 9.5 66 11 C63.8 12.6 62 14.5 61.4 17.2 Z"
                fill={accent}
                fillOpacity="0.62"
              />
              <path
                d="M50 18.5 C53 16 58.5 16.5 62.5 19.2 L66 22.8 C67.2 25 66.2 28.2 63.5 29 C60 29.8 55.5 28.8 52.5 27 L49.5 25 Z"
                fill="currentColor"
              />
              <g ref={rig.ear}>
                <ellipse cx="53.5" cy="20.2" rx="3.2" ry="1.6" transform="rotate(-24 53.5 20.2)" fill="currentColor" fillOpacity="0.78" />
              </g>
              {/* Subtle nose ring */}
              <circle cx="65.2" cy="28.2" r="1.6" fill="none" stroke={accent} strokeWidth="0.9" opacity="0.75" />
              <circle cx="60.4" cy="21.5" r="1.1" fill={eyeCut} />
            </g>
          </g>
        </svg>
      );

    case 'tiger':
      return (
        <svg viewBox="0 0 80 48" className="w-[58px] h-[35px] overflow-visible" aria-hidden="true">
          {/* Pounce launch dust */}
          <g ref={rig.fx} opacity="0">
            <circle cx="18" cy="42" r="2.2" fill="currentColor" opacity="0.38" />
            <circle cx="12" cy="40" r="1.5" fill={accent} opacity="0.35" />
          </g>
          <g ref={rig.body}>
            {/* Long ringed feline tail */}
            <g ref={rig.tail}>
              <path
                d="M20 25 C12 24 8 18 11 13.5 C12.5 11.5 15.5 12 15 14"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                opacity="0.88"
              />
              <path
                d="M14.5 22.5 L12.5 20.5 M10.5 17.5 L12.5 16.5"
                stroke={eyeCut}
                strokeWidth="1.1"
                strokeLinecap="round"
                opacity="0.55"
              />
            </g>
            {/* Far muscular legs */}
            <g ref={rig.legBR}>
              <path d="M27 29 L24 37 L22 44 L25.4 44 L28 37 L31 29.5 Z" fill="currentColor" fillOpacity="0.58" />
            </g>
            <g ref={rig.legFR}>
              <path d="M44 29 L47 37 L49.5 44 L52.6 43.5 L50.2 36.5 L47.6 29 Z" fill="currentColor" fillOpacity="0.58" />
            </g>
            {/* Sleek lithe feline torso */}
            <path
              d="M19 26 C20 20 27 18.5 38 19.5 C44 19.8 49 20 52 22.5 C52.5 26 50.5 30.2 46.5 31.2 C39 32.2 27 32.2 21 30 C19 29 18.5 27.5 19 26 Z"
              fill="currentColor"
            />
            {/* Signature curved tiger stripes */}
            <path
              d="M27 20.5 C26.5 23.5 27 26.2 28 28 M32.5 20.2 C31.8 23.5 32.2 26.5 33.2 28.5 M38 20.5 C37.2 23.5 37.8 26.5 38.8 28.5 M43.5 21 C42.8 23.8 43.2 26.2 44 27.8"
              fill="none"
              stroke={eyeCut}
              strokeWidth="1.35"
              strokeLinecap="round"
              opacity="0.52"
            />
            {/* Near legs with rounded paw pads */}
            <g ref={rig.legBL}>
              <path d="M22.5 29 L20 37 L22.5 44.2 L26 44.2 L24.5 37.2 L27 29.5 Z" fill="currentColor" />
            </g>
            <g ref={rig.legFL}>
              <path d="M47.5 29 L45.8 37 L44.2 44.2 L47.6 44.2 L49.5 37 L51.5 29.2 Z" fill="currentColor" />
            </g>
            {/* Proud tiger head, cheek ruff & rounded ears */}
            <g ref={rig.head}>
              <g ref={rig.ear}>
                <circle cx="54.2" cy="16.8" r="2.6" fill="currentColor" />
                <circle cx="54.3" cy="16.9" r="1.2" fill={accent} fillOpacity="0.65" />
              </g>
              <path
                d="M49.5 22.5 C51.5 18 56 16.2 60.8 17.5 C64.2 18.5 66.2 21.5 65.4 24.8 C64 27.5 60 28.5 56 27.8 C53.5 29.2 50.5 28 49.5 25.5 Z"
                fill="currentColor"
              />
              {/* Forehead & cheek markings */}
              <path
                d="M57 18.4 L59.5 19.2 M56.5 20.2 L59 20.6"
                stroke={accent}
                strokeWidth="1"
                strokeLinecap="round"
                opacity="0.7"
              />
              <circle cx="61.2" cy="21" r="1.15" fill={eyeCut} />
            </g>
          </g>
        </svg>
      );

    case 'rabbit':
      return (
        <svg viewBox="0 0 80 48" className="w-[54px] h-[33px] overflow-visible" aria-hidden="true">
          {/* Playful binky hop sparkle */}
          <g ref={rig.fx} opacity="0">
            <path d="M24 18 L25.2 21 L28 22 L25.2 23 L24 26 L22.8 23 L20 22 L22.8 21 Z" fill={accent} />
            <circle cx="17" cy="26" r="1.1" fill="currentColor" opacity="0.65" />
          </g>
          <g ref={rig.body}>
            {/* Fluffy layered cotton tail */}
            <g ref={rig.tail}>
              <circle cx="21.5" cy="32.5" r="4.2" fill="currentColor" fillOpacity="0.76" />
              <circle cx="19.5" cy="31.5" r="2.2" fill={accent} fillOpacity="0.45" />
            </g>
            {/* Strong folded hind leg */}
            <g ref={rig.legBL}>
              <path
                d="M27 33 C25 36.5 24 40 27 42.5 L35.5 42.8 C36.8 42.8 37.2 41 35.8 40.2 L31.5 39.2 C33 36.8 33.5 34.5 32 32.5 Z"
                fill="currentColor"
                fillOpacity="0.88"
              />
            </g>
            {/* Soft plump teardrop rabbit body */}
            <path
              d="M23 33.5 C23 25.5 30 22 39 23.5 C46 24.5 50.5 29 50.5 34.5 C50.5 38.8 44 40.5 35.5 40 C27.5 39.5 23 37.5 23 33.5 Z"
              fill="currentColor"
            />
            <path
              d="M28 32 C32 29.5 38 29.5 43.5 31.8"
              fill="none"
              stroke={eyeCut}
              strokeWidth="1.1"
              strokeLinecap="round"
              opacity="0.25"
            />
            {/* Dainty forepaw */}
            <g ref={rig.legFL}>
              <path
                d="M46.5 34.5 L49.5 41.2 L53 41.5 C53.8 41.5 54 40.2 53 39.8 L51 39.2 L49.2 33.8 Z"
                fill="currentColor"
              />
            </g>
            {/* Rounded rabbit head, cheeks & twin articulated long ears */}
            <g ref={rig.head}>
              <g ref={rig.ear}>
                {/* Back ear */}
                <ellipse
                  cx="48.5"
                  cy="14.2"
                  rx="2.6"
                  ry="8.4"
                  transform="rotate(-18 48.5 14.2)"
                  fill="currentColor"
                  fillOpacity="0.72"
                />
                {/* Front ear with inner ear shell */}
                <ellipse
                  cx="52.5"
                  cy="14.4"
                  rx="2.8"
                  ry="8.8"
                  transform="rotate(-7 52.5 14.4)"
                  fill="currentColor"
                />
                <ellipse
                  cx="52.6"
                  cy="14.8"
                  rx="1.35"
                  ry="5.8"
                  transform="rotate(-7 52.6 14.8)"
                  fill={accent}
                  fillOpacity="0.6"
                />
              </g>
              <path
                d="M45.5 26 C46.5 21 51.5 19.5 56.5 21.5 C60.2 23 61.5 26.2 60.5 29 C59 31.8 54 33 49.5 31.8 C46.5 31 45 28.5 45.5 26 Z"
                fill="currentColor"
              />
              {/* Cute nose & bright eye */}
              <circle cx="60.4" cy="27.2" r="1.1" fill={accent} />
              <circle cx="55.6" cy="24.8" r="1.2" fill={eyeCut} />
            </g>
          </g>
        </svg>
      );

    case 'dragon':
      return (
        <svg viewBox="0 0 80 48" className="w-[64px] h-[36px] overflow-visible" aria-hidden="true">
          {/* Orbiting glowing auspicious pearl (龙珠) */}
          <g ref={rig.fx} opacity="0.9">
            <circle cx="74" cy="18" r="5.2" fill={accent} opacity="0.2" />
            <circle cx="74" cy="18" r="2.7" fill={accent} opacity="0.85" />
            <circle cx="73.2" cy="17.2" r="0.9" fill={eyeCut} opacity="0.85" />
          </g>
          <g ref={rig.body}>
            {/* Flowing dragon tail fin */}
            <g ref={rig.tail}>
              <path
                d="M17 25 C11 23 6 26 2.5 24 C5.5 27.5 10 29.5 16.5 27.5 Z"
                fill={accent}
                fillOpacity="0.72"
              />
            </g>
            {/* Tucked soaring dragon claws */}
            <g ref={rig.legBL}>
              <path d="M27 28 L25 33 M25 33 L22.5 34.5 M25 33 L25.5 35.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.72" />
            </g>
            <g ref={rig.legFL}>
              <path d="M47 26 L49 31.5 M49 31.5 L51.8 32.5 M49 31.5 L48.8 34" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.82" />
            </g>
            {/* Sinuous undulating Chinese dragon body */}
            <path
              d="M14 25.5 C20 17.5 27 29.5 35 21.5 C43 13.5 49 25 57 19.5 L59 23 C50 29.5 43 19.5 35 26.5 C27 33.5 20 23.5 14 27.5 Z"
              fill="currentColor"
            />
            {/* Dorsal spine ridge & scale shimmer */}
            <path
              d="M21 20.5 L22.5 18.2 L24.5 20.8 M33.5 21 L35 18.2 L37 20.4 M44 17.8 L45.8 15.2 L47.6 18"
              fill="none"
              stroke={accent}
              strokeWidth="1.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.72"
            />
            <path
              d="M19 25 C25 22 30 26.5 36 22.8 C42 19 47.5 24 53.5 21.5"
              fill="none"
              stroke={eyeCut}
              strokeWidth="0.9"
              strokeDasharray="2 2.2"
              opacity="0.35"
            />
            {/* Noble horned dragon head, branching antlers & flowing whiskers */}
            <g ref={rig.head}>
              {/* Branching antlers */}
              <path
                d="M57 17.5 L53.5 11.5 M55 14 L52 13.2 M59.5 17 L57.5 10.8 M58.5 13.5 L61 11.8"
                stroke="currentColor"
                strokeWidth="1.35"
                strokeLinecap="round"
              />
              {/* Streaming mane & long dragon whiskers */}
              <g ref={rig.ear}>
                <path
                  d="M55 19.5 C51.5 18.5 49 20.5 47 22 M64 23 C67 25.5 70.5 24.5 72 22.5"
                  fill="none"
                  stroke={accent}
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  opacity="0.82"
                />
              </g>
              <path
                d="M55 18.5 C58 16.5 63.5 17 66.8 19.5 C68 20.6 67.5 22.2 65.5 22.6 L62.5 22.4 L65.8 24.2 C64.2 25.6 59.5 25.5 56 23.6 Z"
                fill="currentColor"
              />
              <circle cx="61.6" cy="19.6" r="1.1" fill={eyeCut} />
            </g>
          </g>
        </svg>
      );

    case 'snake':
      return (
        <svg viewBox="0 0 80 48" className="w-[58px] h-[34px] overflow-visible" aria-hidden="true">
          <g ref={rig.body}>
            {/* Tapering whip tail */}
            <g ref={rig.tail}>
              <path
                d="M17 37 C12 39 8 36 5 37.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                opacity="0.78"
              />
            </g>
            {/* Sinuous tapering serpent body with subtle diamond pattern */}
            <path
              d="M15 37 C21 30 27 40 34 33 C41 26 47 37 54 31"
              fill="none"
              stroke="currentColor"
              strokeWidth="4.8"
              strokeLinecap="round"
            />
            <path
              d="M18 35.5 C23 31 28 38.5 34 33 C40 27.5 46 35.5 52 31.8"
              fill="none"
              stroke={eyeCut}
              strokeWidth="1.2"
              strokeDasharray="1.8 3.2"
              strokeLinecap="round"
              opacity="0.45"
            />
            {/* Raised sculpted head & animated forked tongue */}
            <g ref={rig.head}>
              <path
                d="M52 31.8 C55 29.2 58.5 28.5 62.5 29.5 C64.5 30 65.5 31.5 64.5 33 C62.5 34.5 58 34.8 54 33.8 Z"
                fill="currentColor"
              />
              {/* Animated forked tongue */}
              <g ref={rig.fx} opacity="0">
                <path
                  d="M64.5 31.5 L69.2 31.5 M69.2 31.5 L71.6 30 M69.2 31.5 L71.6 33"
                  fill="none"
                  stroke={accent}
                  strokeWidth="1.05"
                  strokeLinecap="round"
                />
              </g>
              <circle cx="60.8" cy="30.8" r="1.05" fill={eyeCut} />
            </g>
          </g>
        </svg>
      );

    case 'goat':
      return (
        <svg viewBox="0 0 80 48" className="w-[56px] h-[34px] overflow-visible" aria-hidden="true">
          {/* Floating meadow dandelion fluff */}
          <g ref={rig.fx} opacity="0">
            <circle cx="64" cy="27" r="1.3" fill={accent} opacity="0.65" />
            <path d="M64 28.5 L64 31.5" stroke={accent} strokeWidth="0.7" opacity="0.6" />
          </g>
          <g ref={rig.body}>
            {/* Cute fluffy short tail */}
            <g ref={rig.tail}>
              <path d="M21 26 C17 24.5 16.5 21.5 19.5 21.5 C21.5 21.5 22 24 22 26 Z" fill="currentColor" fillOpacity="0.8" />
            </g>
            {/* Far slender hoofed legs */}
            <g ref={rig.legBR}>
              <path d="M29 31 L28.5 44 L31.2 44 L32 31 Z" fill="currentColor" fillOpacity="0.58" />
            </g>
            <g ref={rig.legFR}>
              <path d="M42.5 31 L43 44 L45.6 44 L45.8 31 Z" fill="currentColor" fillOpacity="0.58" />
            </g>
            {/* Scalloped cloud-fluff fleece body */}
            <path
              d="M21 28 C19.5 23 23 18.5 28.5 19.2 C31 15.2 38.5 15 41.8 18.5 C47.2 17.8 50.8 21.8 49.5 26.8 C50.5 31 46.8 34 41.5 33.2 L26.5 33.2 C22.2 33.2 20 31 21 28 Z"
              fill="currentColor"
            />
            {/* Delicate inner fleece curl strokes */}
            <path
              d="M27 25 C28.5 23 31.5 23 32.5 25 M35.5 23 C37 21.2 40 21.2 41 23 M31 28.5 C32.5 26.8 35.5 26.8 36.5 28.5"
              fill="none"
              stroke={eyeCut}
              strokeWidth="1.05"
              strokeLinecap="round"
              opacity="0.32"
            />
            {/* Near slender hoofed legs */}
            <g ref={rig.legBL}>
              <path d="M25 31 L24.5 44 L27.3 44 L28.2 31 Z" fill="currentColor" />
            </g>
            <g ref={rig.legFL}>
              <path d="M46 31 L46.2 44 L48.8 44 L49.2 31 Z" fill="currentColor" />
            </g>
            {/* Gentle goat head, spiral curved horns, beard & drooping ear */}
            <g ref={rig.head}>
              {/* Gracefully curled horn */}
              <path
                d="M52 19 C50 13.5 55.5 11.5 58.2 14.5 C59.8 16.5 58.5 18.8 56.8 18.2"
                fill="none"
                stroke={accent}
                strokeWidth="2.1"
                strokeLinecap="round"
                opacity="0.82"
              />
              <path
                d="M49 23.5 C51 19 56.5 18.2 61 20.8 L63.5 23.2 C64.2 24.8 63 27 60.5 27.5 L57.5 27.8 L56.8 30.2 L54.5 27.8 C51.5 28 49 26.2 49 23.5 Z"
                fill="currentColor"
              />
              {/* Soft floppy ear */}
              <g ref={rig.ear}>
                <ellipse cx="52.5" cy="22.8" rx="3.2" ry="1.5" transform="rotate(28 52.5 22.8)" fill={accent} fillOpacity="0.62" />
              </g>
              <circle cx="58.5" cy="22.5" r="1.05" fill={eyeCut} />
            </g>
          </g>
        </svg>
      );

    case 'monkey':
      return (
        <svg viewBox="0 0 80 48" className="w-[56px] h-[34px] overflow-visible" aria-hidden="true">
          {/* Playful somersault motion swirl */}
          <g ref={rig.fx} opacity="0">
            <path d="M16 20 Q22 14 29 17" fill="none" stroke={accent} strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />
            <circle cx="14" cy="24" r="1.2" fill={accent} opacity="0.55" />
          </g>
          <g ref={rig.body}>
            {/* Long prehensile spiral tail */}
            <g ref={rig.tail}>
              <path
                d="M25 29 C16 29 12 20 16.5 14 C19.5 10.5 24 12.8 22.8 16.2 C21.8 18.5 19.2 17.8 19.5 15.8"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                opacity="0.86"
              />
            </g>
            {/* Far limbs */}
            <g ref={rig.legBR}>
              <path d="M32 30 L28 38 L25 43.5 L28 44 L31.5 38 L35 31 Z" fill="currentColor" fillOpacity="0.58" />
            </g>
            <g ref={rig.legFR}>
              <path d="M43 29 L46 37 L49 43 L51.8 42.2 L48.8 36 L46 28.5 Z" fill="currentColor" fillOpacity="0.58" />
            </g>
            {/* Agile lithe torso */}
            <path
              d="M25 29 C25.5 23 32 20.5 40 21.5 C46 22.2 49.5 25.5 48.5 29.5 C47 33 39 34 32 33 C27.5 32.5 25 31 25 29 Z"
              fill="currentColor"
            />
            {/* Near springy hind leg & nimble front arm */}
            <g ref={rig.legBL}>
              <path d="M28 30.5 L24 38.2 L27.2 44 L30.2 43.2 L27.8 38.2 L31.5 31.2 Z" fill="currentColor" />
            </g>
            <g ref={rig.legFL}>
              <path d="M46 28.5 L49.5 36.5 L53.2 42.5 L55.8 41.5 L52.2 35.2 L49 27.5 Z" fill="currentColor" />
            </g>
            {/* Expressive monkey head, face mask & rounded ear */}
            <g ref={rig.head}>
              <g ref={rig.ear}>
                <circle cx="44.8" cy="18.2" r="3" fill="currentColor" />
                <circle cx="44.8" cy="18.2" r="1.6" fill={accent} fillOpacity="0.65" />
              </g>
              <circle cx="52" cy="18.8" r="6.8" fill="currentColor" />
              {/* Lighter face mask */}
              <path
                d="M52.5 16.5 C55.5 16.5 58.2 18.5 58 21.4 C57.8 23.8 55 24.8 52.5 24.2 C50.8 23.8 50.8 21.5 51.8 20.2 C50.8 18.8 51.2 16.5 52.5 16.5 Z"
                fill={accent}
                fillOpacity="0.42"
              />
              <circle cx="55.2" cy="18.2" r="1.15" fill={eyeCut} />
            </g>
          </g>
        </svg>
      );

    case 'rooster':
      return (
        <svg viewBox="0 0 80 48" className="w-[56px] h-[34px] overflow-visible" aria-hidden="true">
          {/* Morning crow sound wave ripples */}
          <g ref={rig.fx} opacity="0">
            <path d="M63 14 C66 15.5 66 19.5 63 21" fill="none" stroke={accent} strokeWidth="1.2" strokeLinecap="round" />
            <path d="M67 12 C71 14.5 71 20.5 67 23" fill="none" stroke={accent} strokeWidth="1.05" strokeLinecap="round" opacity="0.65" />
          </g>
          <g ref={rig.body}>
            {/* Lush arching multi-feather sickle tail plumes */}
            <g ref={rig.tail}>
              <path
                d="M25 24 C16 20 12 12 19 8.5 C18.5 13 20.5 17 26.5 19.5 Z"
                fill="currentColor"
                fillOpacity="0.88"
              />
              <path
                d="M24 26 C14.5 23 10 17 15 13.5 C16.5 17 19 20.5 25 22.5 Z"
                fill={accent}
                fillOpacity="0.68"
              />
              <path
                d="M24 28 C16 27 12 23 14.5 19.5 C17 22 20 24.5 25 25.5 Z"
                fill="currentColor"
                fillOpacity="0.65"
              />
            </g>
            {/* Spurred bird legs */}
            <g ref={rig.legBL}>
              <path d="M36 33 L34.5 43 M34.5 43 L38.5 43 M34.5 43 L32.2 42.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.62" />
            </g>
            <g ref={rig.legFL}>
              <path d="M41.5 33 L42.5 43.2 M42.5 43.2 L46.8 43.2 M42.5 43.2 L40 42.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            </g>
            {/* Puffed proud rooster body */}
            <path
              d="M24 27 C24.5 20 32.5 18 41 20.5 C46.5 22.2 49.5 27.5 46.5 32.2 C43 35.8 33.5 36.2 27.5 33 C24.8 31.5 23.8 29.2 24 27 Z"
              fill="currentColor"
            />
            {/* Articulated folded wing (flutters when crowing!) */}
            <g ref={rig.ear}>
              <path
                d="M30 24.5 C35 23 41 24.5 43.5 28.5 C39.5 31 33.5 30.8 29.5 28.2 Z"
                fill={eyeCut}
                fillOpacity="0.28"
              />
            </g>
            {/* Regal neck, triple-lobed comb, wattle & sharp beak */}
            <g ref={rig.head}>
              {/* Triple-lobed crown comb */}
              <path
                d="M47 12.2 C46.5 8.8 50 8.5 50.5 11.2 C51.5 8.2 55 9 54.2 12 C56 10.5 57.8 12.2 56.2 14.5 L48.5 14.8 Z"
                fill={accent}
                fillOpacity="0.88"
              />
              {/* Neck hackles & head */}
              <path
                d="M42.5 23.5 C44.5 18.5 47 13.5 51.5 13.5 C55 13.5 57.2 16 56.5 19.5 C55.5 23 51.5 26 46 27.5 Z"
                fill="currentColor"
              />
              {/* Sharp curved beak */}
              <path d="M56.2 16 L62.2 17.8 L56 19.4 Z" fill={accent} fillOpacity="0.88" />
              {/* Wattle under beak */}
              <ellipse cx="55.6" cy="21" rx="1.6" ry="2.2" fill={accent} fillOpacity="0.78" />
              <circle cx="53.4" cy="16.4" r="1.05" fill={eyeCut} />
            </g>
          </g>
        </svg>
      );

    case 'dog':
      return (
        <svg viewBox="0 0 80 48" className="w-[58px] h-[35px] overflow-visible" aria-hidden="true">
          {/* Tiny fluttering butterfly companion */}
          <g ref={rig.fx} opacity="0">
            <ellipse cx="67" cy="22" rx="2.6" ry="1.8" transform="rotate(-24 67 22)" fill={accent} opacity="0.8" />
            <ellipse cx="70.5" cy="22" rx="2.4" ry="1.7" transform="rotate(24 70.5 22)" fill="currentColor" opacity="0.72" />
            <circle cx="68.8" cy="22.8" r="0.7" fill="currentColor" />
          </g>
          <g ref={rig.body}>
            {/* Fluffy curled wagging tail */}
            <g ref={rig.tail}>
              <path
                d="M21 24 C15 21 14 14.5 18.2 12.8 C21 11.8 22.8 14.2 21 16.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.1"
                strokeLinecap="round"
                opacity="0.88"
              />
            </g>
            {/* Far agile legs */}
            <g ref={rig.legBR}>
              <path d="M28 30 L26.5 38 L26 44 L29 44 L30 37.8 L31.8 30 Z" fill="currentColor" fillOpacity="0.58" />
            </g>
            <g ref={rig.legFR}>
              <path d="M43 30 L44 38 L45.5 44 L48.4 44 L47.2 37.5 L46.6 30 Z" fill="currentColor" fillOpacity="0.58" />
            </g>
            {/* Athletic canine torso */}
            <path
              d="M20.5 26.5 C21 20.5 27.5 19.5 38 20.2 C44.5 20.5 49 21 51.5 24 C52 27.5 49.5 31.2 45 31.8 C38 32.5 27.5 32.5 22.5 30.2 C20.8 29.5 20.3 28 20.5 26.5 Z"
              fill="currentColor"
            />
            {/* Subtle collar accent */}
            <path
              d="M47 21.5 C48.5 24 48.2 27.5 46.8 30"
              fill="none"
              stroke={accent}
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.78"
            />
            {/* Near legs */}
            <g ref={rig.legBL}>
              <path d="M24 30 L22.5 38 L23.5 44.2 L26.5 44.2 L26 38 L28 30 Z" fill="currentColor" />
            </g>
            <g ref={rig.legFL}>
              <path d="M46.5 30 L46.5 38 L47.5 44.2 L50.5 44.2 L50 37.8 L50.2 30 Z" fill="currentColor" />
            </g>
            {/* Friendly perky-eared dog head */}
            <g ref={rig.head}>
              <g ref={rig.ear}>
                <path d="M51 17.5 L48.5 11.2 L54.2 15.5 Z" fill="currentColor" fillOpacity="0.72" />
                <path d="M53.5 17.2 L53 10.8 L57.5 16 Z" fill="currentColor" />
                <path d="M54 15.8 L53.8 12.6 L56.2 15.6 Z" fill={accent} fillOpacity="0.55" />
              </g>
              <path
                d="M48 22.5 C49.5 17 53.5 15.2 58 16.5 L64.5 19.2 C66.2 20 66 23 63.5 24.2 L58 25.2 C55 27.2 50.5 27 48.5 24.8 Z"
                fill="currentColor"
              />
              <circle cx="64.6" cy="20.4" r="1.25" fill={accent} />
              <circle cx="57.6" cy="19.2" r="1.15" fill={eyeCut} />
            </g>
          </g>
        </svg>
      );

    case 'pig':
      return (
        <svg viewBox="0 0 80 48" className="w-[56px] h-[34px] overflow-visible" aria-hidden="true">
          {/* Clover snuffle sparkle */}
          <g ref={rig.fx} opacity="0">
            <circle cx="67" cy="31" r="1.3" fill={accent} />
            <circle cx="70" cy="27.5" r="0.95" fill="currentColor" opacity="0.65" />
          </g>
          <g ref={rig.body}>
            {/* Springy curly corkscrew tail */}
            <g ref={rig.tail}>
              <path
                d="M21 27 C15.5 26 14 21.8 17 21 C19.5 20.5 19.5 24.2 16.8 24 C14.5 23.8 13.5 21.5 14.5 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                opacity="0.82"
              />
            </g>
            {/* Far dainty trotters */}
            <g ref={rig.legBR}>
              <path d="M31 34 L30.8 43.2 L34 43.2 L34.6 34 Z" fill="currentColor" fillOpacity="0.58" />
            </g>
            <g ref={rig.legFR}>
              <path d="M43 34 L43.5 43.2 L46.5 43.2 L46.6 34 Z" fill="currentColor" fillOpacity="0.58" />
            </g>
            {/* Plump rounded pig body */}
            <path
              d="M20 28.5 C20 20.5 28 17 39.5 17.5 C49 18 56 22 56.5 28.5 C57 34.5 49.5 37.5 38.5 37.5 C27.5 37.5 20 34.5 20 28.5 Z"
              fill="currentColor"
            />
            <path
              d="M27 29.5 C32 32.2 42 32.2 48.5 29.8"
              fill="none"
              stroke={eyeCut}
              strokeWidth="1.15"
              strokeLinecap="round"
              opacity="0.25"
            />
            {/* Near dainty trotters */}
            <g ref={rig.legBL}>
              <path d="M27 34 L26.5 43.2 L29.8 43.2 L30.5 34 Z" fill="currentColor" />
            </g>
            <g ref={rig.legFL}>
              <path d="M47 34 L47.2 43.2 L50.4 43.2 L50.8 34 Z" fill="currentColor" />
            </g>
            {/* Pig head, upturned snout & bouncing floppy ears */}
            <g ref={rig.head}>
              <path
                d="M50 22.5 C53.5 21 58.5 22 61 25.5 C61.5 28.8 59.5 32.5 55.5 33.2 C51.5 33.8 48.5 31 48.5 27 Z"
                fill="currentColor"
              />
              {/* Upturned snout */}
              <rect x="59.5" y="25.2" width="6.2" height="5.8" rx="2.6" fill={accent} fillOpacity="0.72" />
              <circle cx="63.4" cy="27.4" r="0.75" fill={eyeCut} opacity="0.85" />
              <circle cx="63.4" cy="29.4" r="0.75" fill={eyeCut} opacity="0.85" />
              {/* Floppy folded ear */}
              <g ref={rig.ear}>
                <path
                  d="M51 22 C52 17.5 56.5 17 57.8 20.5 C56.2 21.8 53.5 22.5 51 22 Z"
                  fill={accent}
                  fillOpacity="0.65"
                />
              </g>
              <circle cx="56.5" cy="25.2" r="1.15" fill={eyeCut} />
            </g>
          </g>
        </svg>
      );
  }
}

function applyFrameToDom(
  zodiacKey: ZodiacKey,
  frame: ZodiacFrame,
  elapsedSec: number,
  moverEl: HTMLDivElement | null,
  farHillsEl: SVGSVGElement | null,
  nearHillsEl: SVGSVGElement | null,
  rig: RigRefs
) {
  if (moverEl) {
    moverEl.style.transform = `translate3d(${frame.x.toFixed(2)}px, ${frame.y.toFixed(2)}px, 0)`;
  }

  if (farHillsEl) {
    const pct = (elapsedSec * 0.95) % 50;
    farHillsEl.style.transform = `translate3d(-${pct.toFixed(3)}%, 0, 0)`;
  }
  if (nearHillsEl) {
    const pct = (elapsedSec * 1.65) % 50;
    nearHillsEl.style.transform = `translate3d(-${pct.toFixed(3)}%, 0, 0)`;
  }

  const pivots = RIG_PIVOTS[zodiacKey];
  const [bx, by] = pivots.body;
  const [hx, hy] = pivots.head;
  const [tx, ty] = pivots.tail;
  const [ex, ey] = pivots.ear;
  const [fxCx, fxCy] = pivots.fx;

  rig.body.current?.setAttribute(
    'transform',
    `translate(${bx} ${by}) rotate(${frame.bodyRotate.toFixed(2)}) scale(${frame.bodyScaleX.toFixed(3)} ${frame.bodyScaleY.toFixed(3)}) translate(${-bx} ${-by})`
  );

  rig.head.current?.setAttribute(
    'transform',
    `translate(0 ${frame.headY.toFixed(2)}) rotate(${frame.headRotate.toFixed(2)} ${hx} ${hy})`
  );

  rig.tail.current?.setAttribute(
    'transform',
    `rotate(${frame.tailAngle.toFixed(2)} ${tx} ${ty})`
  );

  rig.ear.current?.setAttribute(
    'transform',
    `rotate(${frame.earAngle.toFixed(2)} ${ex} ${ey})`
  );

  if (pivots.legFL) {
    const [lx, ly] = pivots.legFL;
    rig.legFL.current?.setAttribute('transform', `rotate(${frame.legAAngle.toFixed(2)} ${lx} ${ly})`);
  }
  if (pivots.legFR) {
    const [lx, ly] = pivots.legFR;
    rig.legFR.current?.setAttribute('transform', `rotate(${frame.legBAngle.toFixed(2)} ${lx} ${ly})`);
  }
  if (pivots.legBL) {
    const [lx, ly] = pivots.legBL;
    rig.legBL.current?.setAttribute('transform', `rotate(${frame.legBAngle.toFixed(2)} ${lx} ${ly})`);
  }
  if (pivots.legBR) {
    const [lx, ly] = pivots.legBR;
    rig.legBR.current?.setAttribute('transform', `rotate(${frame.legAAngle.toFixed(2)} ${lx} ${ly})`);
  }

  if (rig.fx.current) {
    rig.fx.current.setAttribute('opacity', frame.fxOpacity.toFixed(3));
    rig.fx.current.setAttribute(
      'transform',
      `translate(${(fxCx + frame.fxX).toFixed(2)} ${(fxCy + frame.fxY).toFixed(2)}) scale(${frame.fxScale.toFixed(3)}) translate(${-fxCx} ${-fxCy})`
    );
  }
}

export function ZodiacScene({ zodiac }: ZodiacSceneProps) {
  const stageRef = useRef<HTMLButtonElement>(null);
  const moverRef = useRef<HTMLDivElement>(null);
  const farHillsRef = useRef<SVGSVGElement>(null);
  const nearHillsRef = useRef<SVGSVGElement>(null);

  const bodyRef = useRef<SVGGElement>(null);
  const headRef = useRef<SVGGElement>(null);
  const tailRef = useRef<SVGGElement>(null);
  const earRef = useRef<SVGGElement>(null);
  const legFLRef = useRef<SVGGElement>(null);
  const legFRRef = useRef<SVGGElement>(null);
  const legBLRef = useRef<SVGGElement>(null);
  const legBRRef = useRef<SVGGElement>(null);
  const fxRef = useRef<SVGGElement>(null);

  const joyStartMsRef = useRef<number | null>(null);

  useEffect(() => {
    const rig: RigRefs = {
      body: bodyRef,
      head: headRef,
      tail: tailRef,
      ear: earRef,
      legFL: legFLRef,
      legFR: legFRRef,
      legBL: legBLRef,
      legBR: legBRRef,
      fx: fxRef,
    };

    const getStageWidth = () => stageRef.current?.clientWidth || 540;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    joyStartMsRef.current = null;
    const cycle = ZODIAC_CYCLE_SECONDS[zodiac.key];
    const startOffset = cycle * ZODIAC_INITIAL_PHASE[zodiac.key];

    if (prefersReducedMotion) {
      const calmFrame = evaluateZodiacFrame(zodiac.key, cycle * 0.42, getStageWidth(), 0);
      applyFrameToDom(zodiac.key, calmFrame, 0, moverRef.current, farHillsRef.current, nearHillsRef.current, rig);
      return;
    }

    let rafId = 0;
    let elapsedSec = startOffset;
    let lastTs: number | null = null;

    const tick = (nowMs: number) => {
      if (document.visibilityState === 'hidden') {
        lastTs = null;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      if (lastTs !== null) {
        const dt = Math.min(0.08, Math.max(0, (nowMs - lastTs) / 1000));
        elapsedSec += dt;
      }
      lastTs = nowMs;

      let joyProgress = 0;
      if (joyStartMsRef.current !== null) {
        const jp = (nowMs - joyStartMsRef.current) / 620;
        if (jp >= 1) {
          joyStartMsRef.current = null;
          joyProgress = 0;
        } else {
          joyProgress = Math.max(0, jp);
        }
      }

      const frame = evaluateZodiacFrame(zodiac.key, elapsedSec, getStageWidth(), joyProgress);
      applyFrameToDom(zodiac.key, frame, elapsedSec, moverRef.current, farHillsRef.current, nearHillsRef.current, rig);

      rafId = window.requestAnimationFrame(tick);
    };

    // Paint initial frame synchronously so there is zero blank flash
    const firstFrame = evaluateZodiacFrame(zodiac.key, elapsedSec, getStageWidth(), 0);
    applyFrameToDom(zodiac.key, firstFrame, elapsedSec, moverRef.current, farHillsRef.current, nearHillsRef.current, rig);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [zodiac.key]);

  return (
    <button
      ref={stageRef}
      type="button"
      onClick={() => {
        joyStartMsRef.current = performance.now();
      }}
      title={`${zodiac.ganZhiYear}${zodiac.cn}年 · ${zodiac.blessing}（点击互动）`}
      aria-label={`${zodiac.ganZhiYear}${zodiac.cn}年生肖生态动画背景`}
      className="group relative w-full h-[46px] shrink-0 overflow-hidden bg-gradient-to-b from-transparent via-light-primary/[0.015] to-light-primary/[0.045] text-left cursor-pointer select-none focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-light-primary/40"
    >
      {/* Distant Misty Hills (Exact Seamless 540-unit Repeating Wave) */}
      <svg
        ref={farHillsRef}
        viewBox="0 0 1080 48"
        preserveAspectRatio="none"
        className="absolute inset-0 w-[200%] h-full pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M0 33 Q 135 19 270 33 T 540 33 Q 675 19 810 33 T 1080 33 L 1080 48 L 0 48 Z"
          fill="var(--color-light-primary)"
          opacity="0.042"
        />
      </svg>

      {/* Near Meadow Contour (Exact Seamless 540-unit Repeating Wave) */}
      <svg
        ref={nearHillsRef}
        viewBox="0 0 1080 48"
        preserveAspectRatio="none"
        className="absolute inset-0 w-[200%] h-full pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M0 39 Q 135 33 270 39 T 540 39 Q 675 33 810 39 T 1080 39 L 1080 48 L 0 48 Z"
          fill="var(--color-light-primary)"
          opacity="0.065"
        />
        <path
          d="M0 39.5 Q 135 35.5 270 39.5 T 540 39.5 Q 675 35.5 810 39.5 T 1080 39.5"
          fill="none"
          stroke="var(--color-light-primary)"
          strokeWidth="0.85"
          strokeOpacity="0.1"
        />
      </svg>

      {/* Species-Matched Minimalist Habitat Scenery */}
      <svg
        viewBox="0 0 540 48"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <HabitatAccents key={zodiac.key} zodiacKey={zodiac.key} />
      </svg>

      {/* Translucent Pale Ink-Wash Zodiac Creature */}
      <div className="absolute inset-0 pointer-events-none flex items-end pb-[2px]">
        <div
          ref={moverRef}
          className="will-change-transform text-light-primary opacity-[0.38] group-hover:opacity-[0.55] transition-opacity duration-300"
        >
          <ZodiacCreatureSvg
            key={zodiac.key}
            zodiacKey={zodiac.key}
            rig={{
              body: bodyRef,
              head: headRef,
              tail: tailRef,
              ear: earRef,
              legFL: legFLRef,
              legFR: legFRRef,
              legBL: legBLRef,
              legBR: legBRRef,
              fx: fxRef,
            }}
          />
        </div>
      </div>

      {/* Whisper-Subtle Borderless Ink Watermark (No Pill / No Box) */}
      <div className="relative z-10 h-full px-4 pt-1 flex items-start justify-between pointer-events-none">
        <span className="font-label text-[10px] leading-[13px] tracking-wide text-light-primary/35 group-hover:text-light-primary/55 transition-colors">
          {zodiac.ganZhiYear} · {zodiac.cn}年
        </span>
        <span className="font-body text-[10px] leading-[13px] tracking-wide text-light-on-surface-variant/35 group-hover:text-light-on-surface-variant/55 transition-colors">
          {zodiac.blessing}
        </span>
      </div>
    </button>
  );
}
