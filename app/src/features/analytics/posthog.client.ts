"use client";

import posthog from "posthog-js";

import {
  ANALYTICS_CONSENT_COOKIE_NAME,
  getOrCreateAnalyticsVisitorId,
  hasAnalyticsConsent,
  setAnalyticsConsentCookie,
} from "@/features/analytics/posthog.shared";
import { publicEnv } from "@/shared/config/env";

export { ANALYTICS_CONSENT_COOKIE_NAME, hasAnalyticsConsent, setAnalyticsConsentCookie };

export const isClientAnalyticsEnabled = () => {
  if (typeof window === "undefined") {
    return false;
  }

  return Boolean(publicEnv.posthogPublicKey) && hasAnalyticsConsent();
};

export const initPostHogClient = () => {
  const key = publicEnv.posthogPublicKey;
  const host = publicEnv.posthogHost ?? "https://eu.i.posthog.com";

  if (!key || !host) {
    return false;
  }

  if (typeof window === "undefined") {
    return false;
  }

  const visitorId = getOrCreateAnalyticsVisitorId();

  posthog.init(key, {
    api_host: host,
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: true,
    disable_session_recording: true,
    persistence: "cookie",
    respect_dnt: true,
    loaded: (pg) => {
      if (visitorId) {
        pg.identify(visitorId, { source: "varnito_visitor_cookie" });
      }
    },
  });

  if (hasAnalyticsConsent()) {
    posthog.opt_in_capturing();
  } else {
    posthog.opt_out_capturing();
  }

  return true;
};

export const trackClientPosthogEvent = (
  eventName: string,
  properties?: Record<string, string | number | boolean | null | undefined>,
) => {
  if (!isClientAnalyticsEnabled()) {
    return;
  }

  posthog.capture(eventName, properties ?? {});
};

export { posthog };
