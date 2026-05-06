import { describe, expect, it } from "vitest";
import { formatDueLabel, isTodayIso } from "../lib/date";

describe("date helpers", () => {
  it("detects an ISO timestamp on the same local day", () => {
    const now = new Date("2026-05-06T09:00:00+08:00");
    expect(isTodayIso("2026-05-06T18:30:00+08:00", now)).toBe(true);
    expect(isTodayIso("2026-05-07T00:30:00+08:00", now)).toBe(false);
  });

  it("formats missing due time as no reminder", () => {
    expect(formatDueLabel(null)).toBe("No reminder");
  });

  it("formats a concrete reminder time", () => {
    expect(formatDueLabel("2026-05-06T18:30:00+08:00")).toContain("2026");
  });
});
