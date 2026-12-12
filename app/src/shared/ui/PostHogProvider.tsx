"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import {
  hasAnalyticsConsent,
  initPostHogClient,
  isClientAnalyticsEnabled,
  posthog,
  trackClientPosthogEvent,
} from "@/features/analytics/posthog.client";

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const initializedRef = useRef(false);

  const initPostHog = () => {
    if (!initializedRef.current) {
      initializedRef.current = initPostHogClient();
    }

    if (!initializedRef.current) {
      return;
    }

    if (hasAnalyticsConsent()) {
      posthog.opt_in_capturing();
    } else {
      posthog.opt_out_capturing();
    }
  };

  useEffect(() => {
    initPostHog();

    const handleConsentChange = (event: Event) => {
      const granted = (event as CustomEvent<{ granted?: boolean }>).detail?.granted ?? hasAnalyticsConsent();
      if (!granted) {
        posthog.opt_out_capturing();
        return;
      }

      initPostHog();
      if (typeof window !== "undefined") {
        posthog.capture("$pageview", {
          $current_url: window.location.href,
          pathname,
        });
      }
    };

    window.addEventListener("varnito:analytics-consent", handleConsentChange);
    return () => window.removeEventListener("varnito:analytics-consent", handleConsentChange);
  }, [pathname]);

  useEffect(() => {
    if (!isClientAnalyticsEnabled()) {
      posthog.opt_out_capturing();
      return;
    }

    posthog.opt_in_capturing();

    if (typeof window !== "undefined") {
      posthog.capture("$pageview", {
        $current_url: window.location.href,
        pathname,
      });
    }
  }, [pathname]);

  return <>{children}</>;
}

export { trackClientPosthogEvent };
