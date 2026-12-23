import test from 'node:test';
import assert from 'node:assert/strict';
import type { ZodiacKey } from '../data/lunarCalendar';
import {
  ZODIAC_CYCLE_SECONDS,
  evaluateZodiacFrame,
} from './zodiacChoreography';

const ALL_ZODIACS: ZodiacKey[] = [
  'rat',
  'ox',
  'tiger',
  'rabbit',
  'dragon',
  'snake',
  'horse',
  'goat',
  'monkey',
  'rooster',
  'dog',
  'pig',
];

test('evaluateZodiacFrame produces finite multi-phase motion across all 12 zodiacs', () => {
  for (const key of ALL_ZODIACS) {
    const cycle = ZODIAC_CYCLE_SECONDS[key];
    const phases = new Set<string>();
    const xs: number[] = [];
    const ys: number[] = [];

    for (let i = 0; i < 40; i += 1) {
      const elapsed = (cycle * i) / 40;
      const frame = evaluateZodiacFrame(key, elapsed, 540, 0);
      assert.ok(Number.isFinite(frame.x), `${key} x should be finite`);
      assert.ok(Number.isFinite(frame.y), `${key} y should be finite`);
      assert.ok(Number.isFinite(frame.bodyRotate), `${key} bodyRotate should be finite`);
      assert.ok(frame.y >= -20 && frame.y <= 10, `${key} y out of stage bounds: ${frame.y}`);
      phases.add(frame.phase);
      xs.push(frame.x);
      ys.push(frame.y);
    }

    // Every zodiac should exhibit at least 2 distinct behavioral phases (not a single flat walk)
    assert.ok(
      phases.size >= 2,
      `${key} should have multiple habit phases, got: ${Array.from(phases).join(', ')}`
    );

    // Every zodiac should traverse the full width from left entry to right exit
    assert.ok(xs[0] < 0, `${key} should enter smoothly from left edge`);
    assert.ok(xs[xs.length - 1] > 480, `${key} should traverse across the full app width`);
  }
});

test('species-specific pauses settle legs cleanly and activate characteristic actions', () => {
  // Ox grazing at p=0.45: legs still, head lowered
  const oxGraze = evaluateZodiacFrame('ox', ZODIAC_CYCLE_SECONDS.ox * 0.45, 540);
  assert.equal(oxGraze.phase, 'graze');
  assert.equal(oxGraze.legAAngle, 0);
  assert.ok(oxGraze.headRotate > 12);

  // Snake flicking tongue at p=0.42: head raised, tongue visible
  const snakeFlick = evaluateZodiacFrame('snake', ZODIAC_CYCLE_SECONDS.snake * 0.42, 540);
  assert.equal(snakeFlick.phase, 'raise_flick');
  assert.ok(snakeFlick.headRotate < -10);
  assert.ok(snakeFlick.fxOpacity > 0.3);

  // Rooster crowing at p=0.65: head tilted skyward, crow sound rings visible
  const roosterCrow = evaluateZodiacFrame('rooster', ZODIAC_CYCLE_SECONDS.rooster * 0.65, 540);
  assert.equal(roosterCrow.phase, 'crow');
  assert.ok(roosterCrow.headRotate < -12);
  assert.ok(roosterCrow.fxOpacity > 0.1);

  // Dragon soaring continuously with glowing pearl
  const dragonClimb = evaluateZodiacFrame('dragon', ZODIAC_CYCLE_SECONDS.dragon * 0.25, 540);
  assert.ok(dragonClimb.fxOpacity > 0.8);

  // Click joy overlay boosts vertical arc smoothly
  const normal = evaluateZodiacFrame('horse', 3, 540, 0);
  const joyful = evaluateZodiacFrame('horse', 3, 540, 0.5);
  assert.ok(joyful.y < normal.y - 5);
});
