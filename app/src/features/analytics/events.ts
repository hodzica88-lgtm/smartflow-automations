import { cookies } from "next/headers";

import { captureServerPosthogEvent } from "@/features/analytics/posthog.server";
import {
  ANALYTICS_CONSENT_COOKIE_NAME,
  ANALYTICS_VISITOR_ID_COOKIE_NAME,
  getAnalyticsVisitorIdFromCookie,
  hasAnalyticsConsent,
} from "@/features/analytics/posthog.shared";
import { loadServerEnv } from "@/shared/config/env";
import type { MarketCode } from "@/shared/i18n/market";
import { createSupabaseServiceRoleClient } from "@/shared/lib/supabase/server";

export type AnalyticsEventName =
  | "landing_view"
  | "visitor"
  | "demo_entry"
  | "demo_opened"
  | "acquisition_attributed"
  | "registration_started"
  | "registration_completed"
  | "company_created"
  | "trial_started"
  | "trial_cancelled"
  | "paid_customer"
  | "subscription_cancelled"
  | "auth_login_success"
  | "auth_forgot_password_requested"
  | "billing_checkout_started"
  | "billing_portal_opened"
  | "lead_created_public"
  | "lead_created_public_ai_chat"
  | "lead_created_manual"
  | "inquiry_chat_started"
  | "inquiry_chat_completed"
  | "inquiry_chat_fallback_form"
  | "leads_export_requested"
  | "team_invite_sent"
  | "team_invite_resent"
  | "team_member_removed"
  | "team_invite_accepted";

type Primitive = string | number | boolean | null;

type AnalyticsMetadata = Record<string, Primitive>;

type TrackAnalyticsEventInput = {
  eventName: AnalyticsEventName;
  market?: MarketCode | "unknown";
  companyId?: string | null;
  isAuthenticated?: boolean;
  metadata?: AnalyticsMetadata;
};

const SENSITIVE_METADATA_KEYS = [
  "email",
  "phone",
  "name",
  "full_name",
  "password",
  "token",
  "secret",
  "address",
] as const;

const isAnalyticsEnabled = async () => {
  try {
    if (!loadServerEnv().analyticsEventsEnabled) {
      return false;
    }

    if (typeof document !== "undefined") {
      return hasAnalyticsConsent();
    }

    const cookieStore = await cookies();
    const cookieHeader = cookieStore.get(ANALYTICS_CONSENT_COOKIE_NAME)?.value ?? null;
    return hasAnalyticsConsent(cookieHeader ?? undefined);
  } catch {
    return false;
  }
};

const sanitizeMetadata = (value: AnalyticsMetadata | undefined): AnalyticsMetadata => {
  if (!value) {
    return {};
  }

  const entries = Object.entries(value)
    .filter(([key]) => !SENSITIVE_METADATA_KEYS.some((needle) => key.toLowerCase().includes(needle)))
    .slice(0, 24);

  return Object.fromEntries(entries);
};

const persistAnalyticsEvent = async (input: TrackAnalyticsEventInput) => {
  const supabase = createSupabaseServiceRoleClient();

  await supabase.from("analytics_events").insert({
    event_name: input.eventName,
    market: input.market ?? "unknown",
    company_id: input.companyId ?? null,
    is_authenticated: input.isAuthenticated ?? false,
    metadata: sanitizeMetadata(input.metadata),
  });
};

const resolveVisitorIdForServerEvent = async (input: TrackAnalyticsEventInput) => {
  try {
    const cookieStore = await cookies();
    const cookieHeader = cookieStore.get(ANALYTICS_VISITOR_ID_COOKIE_NAME)?.value ?? null;
    const visitorId = getAnalyticsVisitorIdFromCookie(cookieHeader ?? undefined) ?? "anonymous";

    return visitorId;
  } catch {
    return "anonymous";
  }
};

export const trackAnalyticsEvent = async (input: TrackAnalyticsEventInput) => {
  if (!(await isAnalyticsEnabled())) {
    return;
  }

  const visitorId = await resolveVisitorIdForServerEvent(input);

  void captureServerPosthogEvent({
    eventName: input.eventName,
    market: input.market ?? "unknown",
    companyId: input.companyId,
    userId: null,
    visitorId,
    isAuthenticated: input.isAuthenticated,
    metadata: input.metadata,
  }).catch(() => {
    // Telemetry failures must not interrupt product flows.
  });

  // Fire-and-forget so product flows never fail because telemetry write fails.
  void persistAnalyticsEvent(input).catch(() => {
    // Intentionally no throw and no log noise for telemetry failures.
  });
};
