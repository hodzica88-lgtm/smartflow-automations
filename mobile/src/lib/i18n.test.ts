import { describe, expect, it } from "vitest";

import { getCopy } from "./i18n";

describe("mobile copy", () => {
  it("returns German and English labels for the customer app", () => {
    expect(getCopy("de").dashboard).toBe("Dashboard");
    expect(getCopy("en").notifications).toBe("Notifications");
  });
});
