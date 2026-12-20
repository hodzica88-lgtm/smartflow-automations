import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  fetch: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { getSession: mocks.getSession } }),
}));
vi.mock("expo-secure-store", () => ({
  isAvailableAsync: vi.fn(async () => true),
  getItemAsync: vi.fn(),
  setItemAsync: vi.fn(),
  deleteItemAsync: vi.fn(),
}));
vi.mock("@/lib/tenant", () => ({
  assertCompanyAccess: vi.fn(),
  CompanyAccessError: class CompanyAccessError extends Error {
    code: string;
    constructor(code: string, message: string) {
      super(message);
      this.code = code;
    }
  },
  normalizeLeadStatus: vi.fn(),
  normalizeNotificationType: vi.fn(),
}));

import { fetchOwnerDashboard } from "@/lib/supabase";
import type { OwnerDashboardData } from "@/lib/supabase";

const dashboard: OwnerDashboardData = {
  period: "30d",
  overview: {
    registeredCompanies: 1,
    activeTrials: 0,
    expiredTrials: 0,
    payingCustomers: null,
    activeSubscriptions: null,
    canceledSubscriptions: 0,
    mrrMinor: null,
    grossPaymentsMinor: null,
    netRevenueMinor: null,
    newRegistrations: 1,
    trialToPayingCohortSize: 1,
    trialToPayingConversion: null,
  },
  customers: [],
  analytics: {
    available: false,
    period: "30d",
    visitorCount: null,
    pageViews: null,
    demoCalls: null,
    registrationsStarted: null,
    registrationsCompleted: null,
    trialsStarted: null,
    checkoutCalls: null,
    successfulSubscriptions: null,
    visitorSources: null,
  },
  dataSources: {
    supabase: "available",
    stripe: "unavailable",
    posthog: "unavailable",
    heycatch: "unavailable",
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", mocks.fetch);
  mocks.getSession.mockResolvedValue({
    data: { session: { access_token: "test-access-token" } },
    error: null,
  });
  mocks.fetch.mockResolvedValue(new Response(JSON.stringify({ ok: true, data: dashboard }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  }));
});

describe("fetchOwnerDashboard API client", () => {
  it("unwraps the new data envelope and preserves nullable Stripe metrics", async () => {
    await expect(fetchOwnerDashboard("30d")).resolves.toEqual(dashboard);
    expect(mocks.fetch).toHaveBeenCalledWith(
      "https://app.example/api/mobile/owner/dashboard?period=30d",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({ Authorization: "Bearer test-access-token" }),
      }),
    );
  });
});
