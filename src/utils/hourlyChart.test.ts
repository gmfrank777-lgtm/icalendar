import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HOURLY_CHART_BASELINE_Y,
  HOURLY_CHART_CURVE_MAX_Y,
  HOURLY_CHART_CURVE_MIN_Y,
  HOURLY_CHART_VIEWBOX_HEIGHT,
  HOURLY_CHART_VIEWBOX_WIDTH,
  buildHourlyChartLayout,
} from './hourlyChart';
import type { HourlyPoint } from '../data/chinaCities';

test('buildHourlyChartLayout aligns 8 points to exact equal-width column centers and follows temperature contour', () => {
  const sample: HourlyPoint[] = [
    { time: '16:00', temp: 8, precip: 4 },
    { time: '19:00', temp: 7, precip: 15 },
    { time: '22:00', temp: 6, precip: 18 },
    { time: '01:00', temp: 6, precip: 33 },
    { time: '04:00', temp: 6, precip: 21 },
    { time: '07:00', temp: 6, precip: 16 },
    { time: '10:00', temp: 4, precip: 36 },
    { time: '13:00', temp: 5, precip: 16 },
  ];

  const layout = buildHourlyChartLayout(sample);
  assert.equal(layout.points.length, 8);
  assert.equal(layout.viewBoxWidth, HOURLY_CHART_VIEWBOX_WIDTH);
  assert.equal(layout.viewBoxHeight, HOURLY_CHART_VIEWBOX_HEIGHT);

  // Column centers for 8 equal columns
  assert.deepEqual(
    layout.points.map((p) => p.xPercent),
    [6.25, 18.75, 31.25, 43.75, 56.25, 68.75, 81.25, 93.75]
  );

  // Highest temp sits at CURVE_MIN_Y, lowest temp sits at CURVE_MAX_Y
  assert.equal(layout.points[0].y, HOURLY_CHART_CURVE_MIN_Y);
  assert.equal(layout.points[6].y, HOURLY_CHART_CURVE_MAX_Y);

  // Equal temperatures share the exact same vertical height, and higher temps sit higher (smaller y)
  assert.ok(layout.points[0].y < layout.points[1].y);
  assert.ok(layout.points[1].y < layout.points[2].y);
  assert.equal(layout.points[2].y, layout.points[3].y);
  assert.equal(layout.points[3].y, layout.points[4].y);
  assert.equal(layout.points[4].y, layout.points[5].y);
  assert.ok(layout.points[5].y < layout.points[6].y);
  assert.ok(layout.points[7].y < layout.points[6].y);
  assert.ok(layout.points[7].y > layout.points[5].y);

  // yPercent matches y / viewBoxHeight
  for (const pt of layout.points) {
    assert.equal(
      pt.yPercent,
      Math.round((pt.y / HOURLY_CHART_VIEWBOX_HEIGHT) * 10000) / 100
    );
  }

  // Area path closes cleanly along the x-axis baseline
  assert.ok(layout.linePath.startsWith(`M ${layout.edgeStartX} ${layout.points[0].y}`));
  assert.ok(
    layout.areaPath.endsWith(
      `L ${layout.edgeEndX} ${HOURLY_CHART_BASELINE_Y} L ${layout.edgeStartX} ${HOURLY_CHART_BASELINE_Y} Z`
    )
  );
});

test('buildHourlyChartLayout centers flat temperatures and scales gentle 1-degree changes proportionally', () => {
  const flat: HourlyPoint[] = [
    { time: '00:00', temp: 12, precip: 0 },
    { time: '03:00', temp: 12, precip: 10 },
    { time: '06:00', temp: 12, precip: 5 },
  ];
  const flatLayout = buildHourlyChartLayout(flat);
  const midY = (HOURLY_CHART_CURVE_MIN_Y + HOURLY_CHART_CURVE_MAX_Y) / 2;
  assert.deepEqual(
    flatLayout.points.map((p) => p.y),
    [midY, midY, midY]
  );

  const gentle: HourlyPoint[] = [
    { time: '00:00', temp: 10, precip: 0 },
    { time: '03:00', temp: 9, precip: 0 },
  ];
  const gentleLayout = buildHourlyChartLayout(gentle);
  const gentleSpan = gentleLayout.points[1].y - gentleLayout.points[0].y;
  assert.ok(gentleSpan > 0 && gentleSpan < HOURLY_CHART_CURVE_MAX_Y - HOURLY_CHART_CURVE_MIN_Y);
  assert.ok(gentleLayout.points[0].y >= HOURLY_CHART_CURVE_MIN_Y);
  assert.ok(gentleLayout.points[1].y <= HOURLY_CHART_CURVE_MAX_Y);
});

test('buildHourlyChartLayout handles negative temperatures, wide swings, and empty input safely', () => {
  const cold: HourlyPoint[] = [
    { time: '00:00', temp: -18, precip: 20 },
    { time: '03:00', temp: -5, precip: 100 },
    { time: '06:00', temp: -12, precip: 0 },
  ];
  const coldLayout = buildHourlyChartLayout(cold);
  assert.equal(coldLayout.points[1].y, HOURLY_CHART_CURVE_MIN_Y);
  assert.equal(coldLayout.points[0].y, HOURLY_CHART_CURVE_MAX_Y);
  assert.ok(
    coldLayout.points[2].y > HOURLY_CHART_CURVE_MIN_Y &&
      coldLayout.points[2].y < HOURLY_CHART_CURVE_MAX_Y
  );

  const emptyLayout = buildHourlyChartLayout([]);
  assert.equal(emptyLayout.points.length, 0);
  assert.equal(emptyLayout.linePath, '');
  assert.equal(emptyLayout.areaPath, '');
});
