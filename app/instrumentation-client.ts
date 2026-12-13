import { analytics } from "@heycatch/sdk";
import { hasHeyCatchConsent } from "@/features/analytics/posthog.shared";

let initialized = false;

const syncHeyCatchConsent = () => {
  if (typeof window === "undefined") return;

  const host = window.location.hostname.toLowerCase();
  if (host !== "varnito.com" && host !== "www.varnito.com") return;

  if (!hasHeyCatchConsent()) {
    if (initialized) analytics.optOutCapturing();
    return;
  }

  if (!initialized) {
    analytics.init({
      projectKey: "hck_pk_marserRdvmCMKus4dUOVpGE0LBaZ7Nf5",
      optOutCapturingByDefault: true,
      collectIp: false,
      requestBatching: false,
      install: {
        framework: "nextjs",
        frameworkVersion: "16",
        agent: "other",
      },
    });
    initialized = true;
  }

  analytics.optInCapturing();
};

if (typeof window !== "undefined") {
  syncHeyCatchConsent();
  window.addEventListener("varnito:analytics-consent", syncHeyCatchConsent);
}