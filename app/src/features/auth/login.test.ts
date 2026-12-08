import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock("@/features/analytics/events", () => ({ trackAnalyticsEvent: vi.fn() }));
vi.mock("@/features/billing/service", () => ({
  BILLING_ROUTE: "/dashboard/billing",
  getCompanyBillingSnapshot: vi.fn(),
}));
vi.mock("@/features/auth/profile", () => ({ ensureUserProfile: vi.fn() }));
vi.mock("@/features/auth/redirects", () => ({
  getSafePostLoginPath: vi.fn(() => null),
  isOperatorUser: vi.fn(() => false),
}));
vi.mock("@/features/onboarding/company", () => ({ getUserCompanyState: vi.fn() }));
vi.mock("@/shared/i18n/request", () => ({
  getRequestMarket: vi.fn(async () => ({
    market: "de",
    config: { siteUrl: "https://varnito.de", code: "de" },
    host: "varnito.de",
  })),
}));
vi.mock("@/shared/lib/rate-limit/service", () => ({
  enforceActionRateLimit: vi.fn(async () => ({ allowed: true })),
}));
vi.mock("@/shared/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: { signInWithPassword: state.signInWithPassword },
  })),
}));

const { loginAction } = await import("./actions");

describe("loginAction", () => {
  beforeEach(() => {
    state.signInWithPassword.mockReset().mockResolvedValue({
      data: { user: null },
      error: { code: "invalid_credentials" },
    });
  });

  it("trims the email but passes the password to Supabase unchanged", async () => {
    const formData = new FormData();
    formData.set("email", "  kunde@firma.de  ");
    formData.set("password", "  Geheim 123  ");

    await expect(loginAction(formData)).rejects.toThrow("REDIRECT:/login?error=");
    expect(state.signInWithPassword).toHaveBeenCalledTimes(1);
    expect(state.signInWithPassword).toHaveBeenCalledWith({
      email: "kunde@firma.de",
      password: "  Geheim 123  ",
    });
  });

  it("does not coerce a missing password", async () => {
    const formData = new FormData();
    formData.set("email", "kunde@firma.de");

    await expect(loginAction(formData)).rejects.toThrow("REDIRECT:/login?error=");
    expect(state.signInWithPassword).not.toHaveBeenCalled();
  });
});
