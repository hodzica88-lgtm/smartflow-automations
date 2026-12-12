"use client";

import { openAnalyticsConsentBanner } from "@/features/analytics/posthog.shared";

export function AnalyticsConsentLink({ market }: { market: "de" | "us" }) {
  return (
    <button
      type="button"
      onClick={openAnalyticsConsentBanner}
      style={{
        color: "var(--text)",
        fontWeight: 600,
        border: "1px solid var(--border)",
        borderRadius: 999,
        padding: "8px 12px",
        background: "rgba(255,255,255,0.02)",
        cursor: "pointer",
      }}
    >
      {market === "us" ? "Privacy settings" : "Datenschutzeinstellungen"}
    </button>
  );
}

export default AnalyticsConsentLink;
