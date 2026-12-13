export const ANALYTICS_CONSENT_COOKIE_NAME = "varnito_analytics_consent";
export const ANALYTICS_VISITOR_ID_COOKIE_NAME = "varnito_analytics_visitor_id";

export type PosthogCaptureInput = {
  eventName: string;
  market?: string;
  companyId?: string | null;
  userId?: string | null;
  visitorId?: string | null;
  isAuthenticated?: boolean;
  metadata?: Record<string, string | number | boolean | null | undefined>;
};

const parseCookieValue = (cookieHeader: string | undefined, cookieName: string): string | null => {
  if (!cookieHeader) {
    return null;
  }

  const rawCookie = cookieHeader
    .split(";")
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(`${cookieName}=`));

  if (!rawCookie) {
    return null;
  }

  const value = rawCookie.split("=").slice(1).join("=");
  return value || null;
};

export const getAnalyticsVisitorIdFromCookie = (cookieHeader?: string): string | null => {
  if (typeof document !== "undefined") {
    const rawCookie = document.cookie
      .split("; ")
      .find((entry) => entry.startsWith(`${ANALYTICS_VISITOR_ID_COOKIE_NAME}=`));

    if (rawCookie) {
      return rawCookie.split("=").slice(1).join("=") || null;
    }
  }

  return parseCookieValue(cookieHeader, ANALYTICS_VISITOR_ID_COOKIE_NAME);
};

export const getOrCreateAnalyticsVisitorId = (cookieHeader?: string): string => {
  const existingId = getAnalyticsVisitorIdFromCookie(cookieHeader);

  if (existingId) {
    return existingId;
  }

  const generatedId = `visitor_${
    globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
  }`;

  if (typeof document !== "undefined") {
    const expiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toUTCString();
    document.cookie = `${ANALYTICS_VISITOR_ID_COOKIE_NAME}=${generatedId}; path=/; SameSite=Lax; expires=${expiry}`;
  }

  return generatedId;
};

export const getAnalyticsConsentChoice = (cookieHeader?: string): boolean | null => {
  if (typeof document !== "undefined") {
    const rawCookie = document.cookie
      .split("; ")
      .find((entry) => entry.startsWith(`${ANALYTICS_CONSENT_COOKIE_NAME}=`));

    if (rawCookie) {
      const value = rawCookie.split("=")[1];
      if (value === "1" || value === "true") {
        return true;
      }

      if (value === "0" || value === "false") {
        return false;
      }

      return null;
    }
  }

  const value = parseCookieValue(cookieHeader, ANALYTICS_CONSENT_COOKIE_NAME);
  if (value === "1" || value === "true") {
    return true;
  }

  if (value === "0" || value === "false") {
    return false;
  }

  return null;
};

export const hasAnalyticsConsent = (cookieHeader?: string): boolean => {
  return getAnalyticsConsentChoice(cookieHeader) === true;
};

export const setAnalyticsConsentCookie = (granted: boolean) => {
  if (typeof document === "undefined") {
    return;
  }

  const expiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toUTCString();
  document.cookie = `${ANALYTICS_CONSENT_COOKIE_NAME}=${granted ? "1" : "0"}; path=/; SameSite=Lax; expires=${expiry}`;
  if (!granted) {
    document.cookie = `${ANALYTICS_VISITOR_ID_COOKIE_NAME}=; path=/; SameSite=Lax; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  }
};

export const openAnalyticsConsentBanner = () => {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(new CustomEvent("varnito:analytics-consent-banner-open"));
};

export const hasHeyCatchConsent = (): boolean =>
  typeof document !== "undefined" &&
  hasAnalyticsConsent() &&
  parseCookieValue(document.cookie, "varnito_heycatch_consent_v1") === "1";

export const setHeyCatchConsentCookie = (granted: boolean) => {
  if (typeof document === "undefined") return;
  const expiry = new Date(Date.now() + 365 * 86400000).toUTCString();
  document.cookie = `varnito_heycatch_consent_v1=${granted ? "1" : "0"}; path=/; SameSite=Lax; expires=${expiry}`;
};