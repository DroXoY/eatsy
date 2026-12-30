import { describe, expect, it } from "vitest";
import {
  formatCommissionPercent,
  generateScheduleSlots,
  validateManualScheduleTime,
} from "@/shared/utils/schedule";

describe("schedule utilities", () => {
  it("generates today-only slots within operating hours respecting min lead time", () => {
    const now = new Date(2026, 11, 30, 10, 5, 0); // 10:05
    const slots = generateScheduleSlots("08:00:00", "16:00:00", 15, now);

    expect(slots.length).toBeGreaterThan(0);
    // 10:05 + 15 mnt = 10:20 -> rounded up to 15-min increment = 10:30
    expect(slots[0].timeValue).toBe("10:30");
    expect(slots[0].label).toBe("10:30");
    expect(slots[0].iso).toContain("2026-12-30T10:30:00");
  });

  it("returns empty slots when current time is past closing time (no tomorrow option)", () => {
    const lateNow = new Date(2026, 11, 30, 16, 10, 0); // 16:10
    const slots = generateScheduleSlots("08:00:00", "16:00:00", 15, lateNow);

    expect(slots).toHaveLength(0);
  });

  it("validates manual time input for today against operating hours and lead time", () => {
    const now = new Date(2026, 11, 30, 10, 0, 0);

    const outside = validateManualScheduleTime("17:00", "08:00:00", "16:00:00", 15, now);
    expect(outside.valid).toBe(false);

    const tooSoon = validateManualScheduleTime("10:10", "08:00:00", "16:00:00", 15, now);
    expect(tooSoon.valid).toBe(false);

    const ok = validateManualScheduleTime("11:30", "08:00:00", "16:00:00", 15, now);
    expect(ok.valid).toBe(true);
    if (ok.valid) {
      expect(ok.iso).toContain("2026-12-30T11:30:00");
    }
  });

  it("formats commission basis points cleanly", () => {
    expect(formatCommissionPercent(500)).toBe("5%");
    expect(formatCommissionPercent(0)).toBe("0%");
    expect(formatCommissionPercent(450)).toBe("4,5%");
  });
});
