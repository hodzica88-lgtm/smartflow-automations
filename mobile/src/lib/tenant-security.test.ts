import { describe, expect, it } from "vitest";

import { assertCompanyAccess, normalizeLeadStatus, normalizeNotificationType } from "./tenant";

describe("tenant security helpers", () => {
  it("rejects cross-company access and accepts matching company access", () => {
    expect(assertCompanyAccess("company-1", "company-1")).toBe(true);
    expect(assertCompanyAccess("company-1", "company-2")).toBe(false);
    expect(assertCompanyAccess(null, "company-1")).toBe(false);
  });

  it("normalizes valid lead states and keeps invalid values safe", () => {
    expect(normalizeLeadStatus("contacted")).toBe("contacted");
    expect(normalizeLeadStatus("successful")).toBe("successful");
    expect(normalizeLeadStatus("unknown")).toBe("new");
  });

  it("normalizes notification types conservatively", () => {
    expect(normalizeNotificationType("success")).toBe("success");
    expect(normalizeNotificationType("alert")).toBe("alert");
    expect(normalizeNotificationType("unexpected")).toBe("info");
  });
});
