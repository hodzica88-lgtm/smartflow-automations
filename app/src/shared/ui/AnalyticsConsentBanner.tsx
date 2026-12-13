"use client";

import { useEffect, useState } from "react";

import {
  getAnalyticsConsentChoice,
  hasHeyCatchConsent,
  setHeyCatchConsentCookie,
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

const getBannerCopy = (consent: boolean | null, isUs: boolean) => {
  if (isUs) {
    if (consent === true) {
      return {
        title: "Analytics enabled.",
        description: "You can revoke analytics consent at any time.",
        revokeLabel: "Disable analytics",
      };
    }

    return {
      description: "With your permission, PostHog and HeyCatch help us understand website visits, product usage and marketing performance. Data may be processed in the United States. You can decline or withdraw consent at any time. See our Privacy Policy for details.",
      declineLabel: "Decline",
      acceptLabel: "Accept",
    };
  }

  if (consent === true) {
    return {
      title: "Analytics aktiviert.",
      description: "Sie können die Auswertung jederzeit widerrufen.",
      revokeLabel: "Analytics deaktivieren",
    };
  }

  return {
    description: "Wir verwenden Analytics nur mit Ihrer Einwilligung. Dadurch können wir Besucherwege und Produktnutzung verstehen.",
    declineLabel: "Ablehnen",
    acceptLabel: "Akzeptieren",
  };
};

export function AnalyticsConsentBanner() {
  const [consent, setConsent] = useState<boolean | null>(null);
  const [isBannerVisible, setIsBannerVisible] = useState(true);
  const [isUs, setIsUs] = useState(false);

  useEffect(() => {
    const updateConsent = () => {
      const host = window.location.hostname;
      const usMarket = host === "varnito.com" || host === "www.varnito.com" || host === "us.localhost";
      const previousConsent = getAnalyticsConsentChoice();
      const nextConsent = usMarket && previousConsent === true && !hasHeyCatchConsent()
        ? null
        : previousConsent;
      setConsent(nextConsent);
      setIsBannerVisible(nextConsent === null);
      setIsUs(window.location.hostname.endsWith("varnito.com") || window.location.hostname === "us.localhost");
    };

    updateConsent();

    const handleBannerOpen = () => setIsBannerVisible(true);
    window.addEventListener("varnito:analytics-consent-banner-open", handleBannerOpen);

    return () => {
      window.removeEventListener("varnito:analytics-consent-banner-open", handleBannerOpen);
    };
  }, []);

  if (!isBannerVisible) {
    return null;
  }

  const persistConsent = (granted: boolean) => {
    setAnalyticsConsentCookie(granted);
    if (isUs) setHeyCatchConsentCookie(granted);
    setConsent(granted);
    setIsBannerVisible(false);
    window.dispatchEvent(new CustomEvent("varnito:analytics-consent", { detail: { granted } }));
  };

  const copy = getBannerCopy(consent, isUs);

  if (consent) {
    return (
      <div style={bannerStyle}>
        <div style={rowStyle}>
          <div>
            <strong>{copy.title}</strong> {copy.description}
          </div>
          <div style={actionsStyle}>
            <button type="button" style={buttonStyle} onClick={() => persistConsent(false)}>
              {copy.revokeLabel}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={bannerStyle}>
      <div style={rowStyle}>
        <div>{copy.description}</div>
        <div style={actionsStyle}>
          <button type="button" style={buttonStyle} onClick={() => persistConsent(false)}>
            {copy.declineLabel}
          </button>
          <button type="button" style={primaryButtonStyle} onClick={() => persistConsent(true)}>
            {copy.acceptLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
