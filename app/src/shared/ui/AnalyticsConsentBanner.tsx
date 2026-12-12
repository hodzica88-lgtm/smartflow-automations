"use client";

import { useEffect, useState } from "react";

import {
  ANALYTICS_CONSENT_COOKIE_NAME,
  hasAnalyticsConsent,
  setAnalyticsConsentCookie,
} from "@/features/analytics/posthog.shared";

const bannerStyle = {
  position: "fixed" as const,
  left: 0,
  right: 0,
  bottom: 0,
  zIndex: 1000,
  display: "flex",
  justifyContent: "center",
  padding: "16px 20px",
  background: "rgba(9, 10, 15, 0.96)",
  borderTop: "1px solid rgba(255,255,255,0.12)",
  color: "#f5f5f5",
  boxShadow: "0 -10px 30px rgba(0,0,0,0.2)",
};

const rowStyle = {
  width: "min(1100px, 100%)",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 16,
  flexWrap: "wrap" as const,
};

const actionsStyle = {
  display: "flex",
  gap: 12,
  alignItems: "center",
  flexWrap: "wrap" as const,
};

const buttonStyle = {
  border: "1px solid rgba(255,255,255,0.18)",
  background: "transparent",
  color: "#f5f5f5",
  borderRadius: 999,
  padding: "10px 16px",
  cursor: "pointer",
  fontWeight: 600,
};

const primaryButtonStyle = {
  ...buttonStyle,
  background: "#d5a64a",
  borderColor: "#d5a64a",
  color: "#090a0f",
};

export function AnalyticsConsentBanner() {
  const [consent, setConsent] = useState<boolean | null>(null);

  useEffect(() => {
    setConsent(hasAnalyticsConsent());
  }, []);

  if (consent === null) {
    return null;
  }

  const persistConsent = (granted: boolean) => {
    setAnalyticsConsentCookie(granted);
    setConsent(granted);
    window.dispatchEvent(new CustomEvent("varnito:analytics-consent", { detail: { granted } }));
  };

  if (consent) {
    return (
      <div style={bannerStyle}>
        <div style={rowStyle}>
          <div>
            <strong>Analytics aktiviert.</strong> Sie können die Auswertung jederzeit widerrufen.
          </div>
          <div style={actionsStyle}>
            <button type="button" style={buttonStyle} onClick={() => persistConsent(false)}>
              Analytics deaktivieren
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={bannerStyle}>
      <div style={rowStyle}>
        <div>
          Wir verwenden Analytics nur mit Ihrer Einwilligung. Dadurch können wir Besucherwege und Produktnutzung verstehen.
        </div>
        <div style={actionsStyle}>
          <button type="button" style={buttonStyle} onClick={() => persistConsent(false)}>
            Ablehnen
          </button>
          <button type="button" style={primaryButtonStyle} onClick={() => persistConsent(true)}>
            Akzeptieren
          </button>
        </div>
      </div>
    </div>
  );
}
