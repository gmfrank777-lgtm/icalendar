import type { HourlyPoint } from '../data/chinaCities';

export const HOURLY_CHART_VIEWBOX_WIDTH = 500;
export const HOURLY_CHART_VIEWBOX_HEIGHT = 88;
export const HOURLY_CHART_CURVE_MIN_Y = 22;
export const HOURLY_CHART_CURVE_MAX_Y = 48;
export const HOURLY_CHART_BASELINE_Y = 83;
export const HOURLY_CHART_TICK_END_Y = 87;
export const HOURLY_CHART_EDGE_INSET_X = 8;
export const HOURLY_CHART_MAX_PX_PER_DEGREE = 7;

export interface HourlyChartPoint {
  time: string;
  temp: number;
  precip: number;
  x: number;
  y: number;
  /** Horizontal center percentage (0-100) matching an equal-width column grid */
  xPercent: number;
  /** Vertical position percentage (0-100) on the temperature curve */
  yPercent: number;
}

export interface HourlyChartLayout {
  viewBoxWidth: number;
  viewBoxHeight: number;
  baselineY: number;
  tickEndY: number;
  edgeStartX: number;
  edgeEndX: number;
  points: HourlyChartPoint[];
  linePath: string;
  areaPath: string;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function buildHourlyChartLayout(rawPoints: HourlyPoint[]): HourlyChartLayout {
  const viewBoxWidth = HOURLY_CHART_VIEWBOX_WIDTH;
  const viewBoxHeight = HOURLY_CHART_VIEWBOX_HEIGHT;
  const baselineY = HOURLY_CHART_BASELINE_Y;
  const tickEndY = HOURLY_CHART_TICK_END_Y;

  if (rawPoints.length === 0) {
    return {
      viewBoxWidth,
      viewBoxHeight,
      baselineY,
      tickEndY,
      edgeStartX: HOURLY_CHART_EDGE_INSET_X,
      edgeEndX: viewBoxWidth - HOURLY_CHART_EDGE_INSET_X,
      points: [],
      linePath: '',
      areaPath: '',
    };
  }

  const temps = rawPoints.map((pt) => pt.temp);
  const maxT = Math.max(...temps);
  const minT = Math.min(...temps);
  const tempSpan = maxT - minT;

  const maxAmplitude = HOURLY_CHART_CURVE_MAX_Y - HOURLY_CHART_CURVE_MIN_Y;
  const midY = (HOURLY_CHART_CURVE_MIN_Y + HOURLY_CHART_CURVE_MAX_Y) / 2;
  const effectiveAmplitude =
    tempSpan === 0 ? 0 : Math.min(maxAmplitude, tempSpan * HOURLY_CHART_MAX_PX_PER_DEGREE);
  const topY = midY - effectiveAmplitude / 2;

  const count = rawPoints.length;
  const points: HourlyChartPoint[] = rawPoints.map((pt, idx) => {
    const xRatio = (idx + 0.5) / count;
    const x = round2(xRatio * viewBoxWidth);
    const y =
      tempSpan === 0
        ? midY
        : round2(topY + ((maxT - pt.temp) / tempSpan) * effectiveAmplitude);

    return {
      time: pt.time,
      temp: pt.temp,
      precip: pt.precip,
      x,
      y,
      xPercent: round2(xRatio * 100),
      yPercent: round2((y / viewBoxHeight) * 100),
    };
  });

  const first = points[0];
  const last = points[points.length - 1];
  const edgeStartX = round2(Math.min(HOURLY_CHART_EDGE_INSET_X, first.x));
  const edgeEndX = round2(Math.max(viewBoxWidth - HOURLY_CHART_EDGE_INSET_X, last.x));

  let linePath = `M ${edgeStartX} ${first.y} L ${first.x} ${first.y}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const cx = round2((prev.x + curr.x) / 2);
    linePath += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
  }
  linePath += ` L ${edgeEndX} ${last.y}`;

  const areaPath = `${linePath} L ${edgeEndX} ${baselineY} L ${edgeStartX} ${baselineY} Z`;

  return {
    viewBoxWidth,
    viewBoxHeight,
    baselineY,
    tickEndY,
    edgeStartX,
    edgeEndX,
    points,
    linePath,
    areaPath,
  };
}
