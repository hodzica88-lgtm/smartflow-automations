import "server-only";

import { PostHog } from "posthog-node";

import { loadServerEnv } from "@/shared/config/env";
import type { PosthogCaptureInput } from "@/features/analytics/posthog.shared";

let serverClient: PostHog | null = null;

const getServerClient = () => {
  const env = loadServerEnv();

  if (!env.posthogApiKey || !env.posthogHost) {
    return null;
  }

  if (!serverClient) {
    serverClient = new PostHog(env.posthogApiKey, {
      host: env.posthogHost,
      flushAt: 1,
      flushInterval: 10000,
    });
  }

  return serverClient;
};

export const captureServerPosthogEvent = async (input: PosthogCaptureInput) => {
  const env = loadServerEnv();
  const client = getServerClient();

  if (!env.posthogApiKey || !client) {
    return;
  }

  const distinctId = input.companyId
    ? `company:${input.companyId}`
    : input.userId
      ? `user:${input.userId}`
      : input.visitorId ?? "anonymous";

  try {
    client.capture({
      distinctId,
      event: input.eventName,
      properties: {
        market: input.market ?? "unknown",
        company_id: input.companyId ?? null,
        user_id: input.userId ?? null,
        visitor_id: input.visitorId ?? null,
        is_authenticated: input.isAuthenticated ?? false,
        ...input.metadata,
      },
      timestamp: new Date(),
    });
  } catch {
    // Telemetry writes never stop product flows.
  }
};

export const flushServerPosthog = async () => {
  const client = getServerClient();

  if (!client) {
    return;
  }

  try {
    await client.flush();
  } catch {
    // Best-effort shutdown only.
  }
};
