import { describe, expect, it } from "vitest";

import { getAnalyticsConsentChoice, hasAnalyticsConsent } from "./posthog.shared";

describe("analytics consent helpers", () => {
  it("reads granted and rejected consent states from the cookie header", () => {
    expect(getAnalyticsConsentChoice("varnito_analytics_consent=1; other=value")).toBe(true);
    expect(getAnalyticsConsentChoice("varnito_analytics_consent=0; other=value")).toBe(false);
    expect(getAnalyticsConsentChoice("varnito_analytics_consent=maybe; other=value")).toBeNull();
    expect(getAnalyticsConsentChoice("other=value")).toBeNull();
    expect(hasAnalyticsConsent("varnito_analytics_consent=1; other=value")).toBe(true);
    expect(hasAnalyticsConsent("varnito_analytics_consent=0; other=value")).toBe(false);
  });
});
