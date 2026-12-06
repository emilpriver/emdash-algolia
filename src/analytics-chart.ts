import type { AnalyticsInterval } from "./analytics-types.js";

export interface ChartPoint {
  x: number;
  y: number;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function niceTicks(maxValue: number): { max: number; ticks: number[] } {
  const safeMax = Number.isFinite(maxValue) && maxValue > 0 ? maxValue : 4;
  const rawStep = safeMax / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / magnitude;
  let niceNormalized: number;
  if (normalized <= 1) niceNormalized = 1;
  else if (normalized <= 2) niceNormalized = 2;
  else if (normalized <= 5) niceNormalized = 5;
  else niceNormalized = 10;
  const step = Math.max(1, niceNormalized * magnitude);
  return {
    max: step * 4,
    ticks: [0, step, step * 2, step * 3, step * 4],
  };
}

export function formatCompactCount(value: number): string {
  if (value >= 1_000_000) {
    const scaled = value / 1_000_000;
    return `${scaled >= 10 || Number.isInteger(scaled) ? Math.round(scaled) : scaled.toFixed(1)}M`;
  }
  if (value >= 1_000) {
    const scaled = value / 1_000;
    return `${scaled >= 10 || Number.isInteger(scaled) ? Math.round(scaled) : scaled.toFixed(1)}K`;
  }
  return String(Math.round(value));
}

export function formatAxisDate(date: string, interval: AnalyticsInterval): string {
  const parts = date.split("-").map(Number);
  const year = parts[0];
  const month = parts[1];
  if (!year || !month || month < 1 || month > 12) return date;
  const monthName = MONTHS[month - 1]!;
  if (interval === "month") return `${monthName} ${year}`;
  const day = parts[2];
  if (!day || day < 1 || day > 31) return `${monthName} ${year}`;
  return `${monthName} ${day}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function buildSmoothLinePath(points: ChartPoint[], minY: number, maxY: number): string {
  if (points.length === 0) return "";
  const first = points[0]!;
  if (points.length === 1) return `M ${first.x.toFixed(2)} ${first.y.toFixed(2)}`;

  const n = points.length;
  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    const dx = points[i + 1]!.x - points[i]!.x;
    slopes.push(dx === 0 ? 0 : (points[i + 1]!.y - points[i]!.y) / dx);
  }

  const tangents: number[] = new Array(n).fill(0);
  tangents[0] = slopes[0]!;
  tangents[n - 1] = slopes[n - 2]!;
  for (let i = 1; i < n - 1; i += 1) {
    const prev = slopes[i - 1]!;
    const next = slopes[i]!;
    tangents[i] = prev * next <= 0 ? 0 : (prev + next) / 2;
  }

  for (let i = 0; i < n - 1; i += 1) {
    const slope = slopes[i]!;
    if (slope === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i]! / slope;
      const b = tangents[i + 1]! / slope;
      const sumSq = a * a + b * b;
      if (sumSq > 9) {
        const scale = 3 / Math.sqrt(sumSq);
        tangents[i] = scale * a * slope;
        tangents[i + 1] = scale * b * slope;
      }
    }
  }

  const commands = [`M ${first.x.toFixed(2)} ${first.y.toFixed(2)}`];
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = points[i]!;
    const p1 = points[i + 1]!;
    const dx = (p1.x - p0.x) / 3;
    const c1x = p0.x + dx;
    const c1y = clamp(p0.y + tangents[i]! * dx, minY, maxY);
    const c2x = p1.x - dx;
    const c2y = clamp(p1.y - tangents[i + 1]! * dx, minY, maxY);
    commands.push(
      `C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    );
  }
  return commands.join(" ");
}

export function buildAreaPath(linePath: string, points: ChartPoint[], baselineY: number): string {
  if (!linePath || points.length < 2) return "";
  const first = points[0]!;
  const last = points[points.length - 1]!;
  return `${linePath} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;
}
