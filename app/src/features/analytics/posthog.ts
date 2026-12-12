export {
  ANALYTICS_CONSENT_COOKIE_NAME,
  hasAnalyticsConsent,
  setAnalyticsConsentCookie,
} from "@/features/analytics/posthog.shared";

export type { PosthogCaptureInput } from "@/features/analytics/posthog.shared";

export { captureServerPosthogEvent, flushServerPosthog } from "@/features/analytics/posthog.server";
