import { describe, expect, it } from "vitest";

import {
  buildAreaPath,
  buildSmoothLinePath,
  formatAxisDate,
  formatCompactCount,
  niceTicks,
} from "../src/analytics-chart.js";

describe("analytics-chart", () => {
  it("computes evenly spaced ticks including a fallback for all-zero series", () => {
    expect(niceTicks(0)).toEqual({ max: 4, ticks: [0, 1, 2, 3, 4] });
    expect(niceTicks(73)).toEqual({ max: 80, ticks: [0, 20, 40, 60, 80] });
    expect(niceTicks(68_000)).toEqual({ max: 80_000, ticks: [0, 20_000, 40_000, 60_000, 80_000] });
  });

  it("formats compact axis counts", () => {
    expect(formatCompactCount(0)).toBe("0");
    expect(formatCompactCount(450)).toBe("450");
    expect(formatCompactCount(1_200)).toBe("1.2K");
    expect(formatCompactCount(20_000)).toBe("20K");
    expect(formatCompactCount(1_500_000)).toBe("1.5M");
  });

  it("formats day, week, and month axis dates", () => {
    expect(formatAxisDate("2026-12-06", "day")).toBe("Dec 6");
    expect(formatAxisDate("2026-11-30", "week")).toBe("Nov 30");
    expect(formatAxisDate("2026-12", "month")).toBe("Dec 2026");
    expect(formatAxisDate("invalid", "day")).toBe("invalid");
  });

  it("builds clamped monotone cubic line and closed area paths", () => {
    const points = [
      { x: 0, y: 100 },
      { x: 50, y: 20 },
      { x: 100, y: 100 },
    ];
    const line = buildSmoothLinePath(points, 0, 100);
    expect(line.startsWith("M 0.00 100.00")).toBe(true);
    expect(line).toContain("C ");
    expect(line.endsWith("100.00 100.00")).toBe(true);

    const area = buildAreaPath(line, points, 100);
    expect(area.endsWith("L 100.00 100.00 L 0.00 100.00 Z")).toBe(true);
    expect(buildSmoothLinePath([], 0, 100)).toBe("");
    expect(buildAreaPath("", [], 100)).toBe("");
  });
});
