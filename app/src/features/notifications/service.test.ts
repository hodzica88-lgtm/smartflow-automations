import { describe, expect, it } from "vitest";

import {
  getDueTrialReminderType,
  getTrialReminderTypeForRemainingDays,
} from "./service";

describe("trial reminder helpers", () => {
  it("maps remaining-day thresholds to the expected reminder types", () => {
    expect(getTrialReminderTypeForRemainingDays(15)).toBe("trial_ends_15_days");
    expect(getTrialReminderTypeForRemainingDays(7)).toBe("trial_ends_23_days");
    expect(getTrialReminderTypeForRemainingDays(3)).toBe("trial_ends_27_days");
    expect(getTrialReminderTypeForRemainingDays(1)).toBe("trial_ends_29_days");
    expect(getTrialReminderTypeForRemainingDays(0)).toBeNull();
  });

  it("returns only due reminders for active local trials", () => {
    const now = new Date("2025-01-01T12:00:00Z");

    expect(getDueTrialReminderType(new Date("2025-01-16T12:00:00Z").toISOString(), now)).toBe("trial_ends_15_days");
    expect(getDueTrialReminderType(new Date("2025-01-08T12:00:00Z").toISOString(), now)).toBe("trial_ends_23_days");
    expect(getDueTrialReminderType(new Date("2025-01-04T12:00:00Z").toISOString(), now)).toBe("trial_ends_27_days");
    expect(getDueTrialReminderType(new Date("2025-01-02T12:00:00Z").toISOString(), now)).toBe("trial_ends_29_days");
    expect(getDueTrialReminderType(new Date("2024-12-31T12:00:00Z").toISOString(), now)).toBeNull();
  });
});
