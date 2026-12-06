import { describe, expect, it } from "vitest";

import { formatDuration, formatTimestamp } from "../src/sync-format.js";

describe("sync-format", () => {
  it("formats valid ISO timestamps and passes through invalid strings", () => {
    const formatted = formatTimestamp("2026-12-06T10:36:13.751Z", "en-US");
    expect(formatted).toContain("2026");
    expect(formatted).not.toContain("T10:36:13.751Z");
    expect(formatTimestamp("not-a-date", "en-US")).toBe("not-a-date");
  });

  it("formats elapsed durations across sub-second, seconds, minutes, and hours", () => {
    expect(formatDuration("2026-12-06T10:00:00.000Z", "2026-12-06T10:00:00.400Z")).toBe("<1s");
    expect(formatDuration("2026-12-06T10:00:00.000Z", "2026-12-06T10:00:03.456Z")).toBe("3.5s");
    expect(formatDuration("2026-12-06T10:00:00.000Z", "2026-12-06T10:00:40.113Z")).toBe("40s");
    expect(formatDuration("2026-12-06T10:00:00.000Z", "2026-12-06T10:02:14.000Z")).toBe("2m 14s");
    expect(formatDuration("2026-12-06T10:00:00.000Z", "2026-12-06T11:05:00.000Z")).toBe("1h 5m");
    expect(formatDuration("2026-12-06T10:00:10.000Z", "2026-12-06T10:00:00.000Z")).toBe("—");
    expect(formatDuration("bad", "2026-12-06T10:00:00.000Z")).toBe("—");
  });
});
