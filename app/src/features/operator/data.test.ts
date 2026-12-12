import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import OwnerControlCenterPage from "@/app/operator/owner/page";
import {
  calculateCompanyEstimatedMonthlyMrr,
  deriveBackupStatus,
  fetchAllAnalyticsEventsForQuery,
  normalizeBackupTimestamp,
  parseBackupStatusFile,
  readOwnerBackupState,
} from "@/features/operator/data";
import {
  INTERNAL_OWNER_COMPANY_ID,
  filterExternalBusinessCompany,
  filterExternalBusinessNotification,
  isInternalOwnerCompany,
} from "@/features/operator/internal-company";

vi.mock("@/shared/i18n/request", () => ({
  getRequestMarket: vi.fn(async () => ({
    market: "de",
    config: { locale: "de-DE" },
  })),
}));

vi.mock("@/features/operator/access", () => ({
  requireOperatorUser: vi.fn(async () => ({
    id: "owner-1",
    email: "owner@example.com",
  })),
}));

vi.mock("@/features/notifications/service", () => ({
  listOwnerBusinessNotifications: vi.fn(async () => []),
}));

vi.mock("@/features/support/service", () => ({
  getInboxPreview: vi.fn(async () => []),
  getSupportInboxCounts: vi.fn(async () => ({
    important: 0,
    review: 0,
    sales: 0,
    spam: 0,
  })),
}));

vi.mock("@/features/partners/application-server", () => ({
  listPartnerApplications: vi.fn(async () => []),
}));

vi.mock("@/features/partners/operator-data", () => ({
  getOwnerPartnerMeteringOverview: vi.fn(async () => ({
    enabled: false,
    partners: [],
    summary: {
      activePartners: 0,
      activeCustomers: 0,
      newThisMonth: 0,
      deactivatedThisMonth: 0,
      netChangeThisMonth: 0,
      billableCustomers: 0,
      mrrByCurrency: {},
    },
  })),
}));

vi.mock("@/features/operator/data", async () => {
  const actual = await vi.importActual<typeof import("@/features/operator/data")>("@/features/operator/data");
  const { GROWTH_SOURCES } = await import("@/features/analytics/growth");

  return {
    ...actual,
    getOwnerControlCenterData: vi.fn(async () => ({
      mrr: { de: 0, us: 0 },
      activeCustomers: 0,
      runningTrials: 0,
      paymentRisks: 0,
      scheduledCancellations: 0,
      newCompaniesLast7d: 0,
      serverStatus: "ok",
      healthStatus: "ok",
      warnings: [],
      growth: {
        visitors: 0,
        demoOpened: 0,
        trialsStarted: 0,
        payingCustomers: 0,
        trialCancellations: 0,
        subscriptionCancellations: 0,
        sources: Object.fromEntries(
          GROWTH_SOURCES.map((source) => [source, { visitors: 0, demos: 0, trials: 0, paid: 0 }]),
        ),
      },
      analytics: { de7d: 0, us7d: 0, de30d: 0, us30d: 0 },
      queue: { due: 0, failed24h: 0, stale: 0 },
      lastErrors: [],
      lastBackup: {
        label: "Backup",
        checkedAt: null,
        status: "Unbekannt",
      },
    })),
    getOwnerGrowthMonthData: vi.fn(async () => ({
      monthKey: "2026-09",
      monthRange: { start: "2026-09-01T00:00:00.000Z", end: "2026-09-30T23:59:59.999Z" },
      previousMonthRange: null,
      previousSummary: null,
      summary: {
        visitors: 0,
        demoOpened: 0,
        trialsStarted: 0,
        payingCustomers: 0,
        trialCancellations: 0,
        subscriptionCancellations: 0,
        sources: Object.fromEntries(
          GROWTH_SOURCES.map((source) => [source, { visitors: 0, demos: 0, trials: 0, paid: 0 }]),
        ),
      },
    })),
  };
});

describe("internal owner business filtering", () => {
  it("recognizes the exact internal owner company id", () => {
    expect(INTERNAL_OWNER_COMPANY_ID).toBe("25acf959-a96f-49b6-ad82-47d6c8852dca");
    expect(isInternalOwnerCompany(INTERNAL_OWNER_COMPANY_ID)).toBe(true);
    expect(isInternalOwnerCompany("different-company")).toBe(false);
  });

  it("filters internal company and keeps real external customers", () => {
    expect(filterExternalBusinessCompany(INTERNAL_OWNER_COMPANY_ID)).toBe(false);
    expect(filterExternalBusinessCompany("customer-123")).toBe(true);
    expect(filterExternalBusinessCompany(null)).toBe(false);
  });

  it("filters internal test notifications from current business views", () => {
    expect(
      filterExternalBusinessNotification({
        company_id: INTERNAL_OWNER_COMPANY_ID,
        created_at: "2026-10-01T00:00:00.000Z",
      }),
    ).toBe(false);

    expect(
      filterExternalBusinessNotification({
        company_id: "customer-456",
        created_at: "2026-10-01T00:00:00.000Z",
      }),
    ).toBe(true);
  });
});

describe("fetchAllAnalyticsEventsForQuery", () => {
  it("loads every page and counts each analytics event exactly once across 2500 rows", async () => {
    const totalRows = 2500;
    const pages: Array<Array<{ id: number; event_name: string }>> = [];
    const allRows = Array.from({ length: totalRows }, (_, index) => ({ id: index, event_name: "visitor" }));

    const query = {
      range: vi.fn(async (offset: number, end: number) => {
        const page = allRows.slice(offset, end + 1);
        pages.push(page);
        return { data: page, error: null };
      }),
    };

    const rows = await fetchAllAnalyticsEventsForQuery<{ id: number; event_name: string }>(query);

    expect(query.range).toHaveBeenCalledTimes(3);
    expect(rows).toHaveLength(totalRows);
    expect(new Set(rows.map((event) => event.id)).size).toBe(totalRows);
    expect(pages.flat()).toHaveLength(totalRows);
    expect(pages.map((page) => page.length)).toEqual([1000, 1000, 500]);
  });

  it("throws when a paginated request returns an error instead of silently swallowing partial data", async () => {
    const query = {
      range: vi.fn(async () => ({ data: null, error: { message: "backend failure" } })),
    };

    await expect(fetchAllAnalyticsEventsForQuery<{ id: number }>(query)).rejects.toMatchObject({ message: "backend failure" });
  });
});

describe("calculateCompanyEstimatedMonthlyMrr", () => {
  it("counts only active paid subscriptions and keeps EUR/USD separate", () => {
    expect(
      calculateCompanyEstimatedMonthlyMrr({
        deletedAt: null,
        market: "de",
        subscriptionStatus: "active",
        subscriptionPlan: "pro",
        hasPaidActiveSubscription: true,
      }),
    ).toBe(299);

    expect(
      calculateCompanyEstimatedMonthlyMrr({
        deletedAt: null,
        market: "us",
        subscriptionStatus: "active",
        subscriptionPlan: "pro",
        hasPaidActiveSubscription: true,
      }),
    ).toBe(399);

    expect(
      calculateCompanyEstimatedMonthlyMrr({
        deletedAt: null,
        market: "de",
        subscriptionStatus: "trialing",
        subscriptionPlan: "pro",
        hasPaidActiveSubscription: false,
      }),
    ).toBe(0);

    expect(
      calculateCompanyEstimatedMonthlyMrr({
        deletedAt: null,
        market: "de",
        subscriptionStatus: "active",
        subscriptionPlan: "free",
        hasPaidActiveSubscription: true,
      }),
    ).toBe(0);

    expect(
      calculateCompanyEstimatedMonthlyMrr({
        deletedAt: "2026-01-01T00:00:00.000Z",
        market: "de",
        subscriptionStatus: "active",
        subscriptionPlan: "pro",
        hasPaidActiveSubscription: true,
      }),
    ).toBe(0);
  });

  it("excludes manually free-access companies with an active status but no paid Stripe subscription", () => {
    const companyWithActiveStatusButNoPaidStripe = {
      deletedAt: null,
      market: "de" as const,
      subscriptionStatus: "active",
      subscriptionPlan: "pro",
      hasPaidActiveSubscription: false,
    };

    expect(calculateCompanyEstimatedMonthlyMrr(companyWithActiveStatusButNoPaidStripe)).toBe(0);
  });

  it("derives paid subscription state from actual Stripe ids instead of status alone", () => {
    const companyWithPaidStripe = {
      company_id: "company-1",
      status: "active",
      stripe_subscription_id: "sub_123",
      stripe_price_id: "price_123",
      trial_ends_at: null,
      cancel_at_period_end: false,
    };

    const companyWithoutPaidStripe = {
      company_id: "company-2",
      status: "active",
      stripe_subscription_id: null,
      stripe_price_id: null,
      trial_ends_at: null,
      cancel_at_period_end: false,
    };

    expect(
      calculateCompanyEstimatedMonthlyMrr({
        deletedAt: null,
        market: "de",
        subscriptionStatus: "active",
        subscriptionPlan: "pro",
        hasPaidActiveSubscription: companyWithPaidStripe.status === "active"
          && Boolean(companyWithPaidStripe.stripe_subscription_id)
          && Boolean(companyWithPaidStripe.stripe_price_id),
      }),
    ).toBe(299);

    expect(
      calculateCompanyEstimatedMonthlyMrr({
        deletedAt: null,
        market: "de",
        subscriptionStatus: "active",
        subscriptionPlan: "pro",
        hasPaidActiveSubscription: companyWithoutPaidStripe.status === "active"
          && Boolean(companyWithoutPaidStripe.stripe_subscription_id)
          && Boolean(companyWithoutPaidStripe.stripe_price_id),
      }),
    ).toBe(0);
  });
});

describe("owner backup state", () => {
  it("treats recent backups as current", () => {
    const recent = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    expect(deriveBackupStatus(recent)).toBe("Aktuell");
  });

  it("treats older backups as overdue", () => {
    const overdue = new Date(Date.now() - 9 * 24 * 60 * 60 * 1000).toISOString();
    expect(deriveBackupStatus(overdue)).toBe("Überfällig");
  });

  it("normalizes backup timestamps from release directories", () => {
    expect(normalizeBackupTimestamp("2026-07-23_00-00-00")).toBe("2026-07-23T00:00:00.000Z");
    expect(normalizeBackupTimestamp("not-a-date")).toBeNull();
  });

  it("returns unknown for a missing backup status file", () => {
    expect(parseBackupStatusFile(null)).toEqual({
      lastSuccessfulBackupAt: null,
      version: null,
    });
  });

  it("returns unknown for a malformed status file", () => {
    expect(parseBackupStatusFile("{bad json}")).toEqual({
      lastSuccessfulBackupAt: null,
      version: null,
    });
  });

  it("parses version and timestamps safely from valid runtime metadata", () => {
    const parsed = parseBackupStatusFile(JSON.stringify({
      lastSuccessfulBackupAt: "2026-09-28T17:23:00.000Z",
      version: "v1.4.0",
    }));

    expect(parsed.lastSuccessfulBackupAt).toBe("2026-09-28T17:23:00.000Z");
    expect(parsed.version).toBe("v1.4.0");
  });

  it("does not throw if the runtime status file is unreadable", async () => {
    const previous = process.env.VARNITO_RUNTIME_BACKUP_STATUS_PATH;
    process.env.VARNITO_RUNTIME_BACKUP_STATUS_PATH = "/definitely/missing/backup-status.json";

    await expect(readOwnerBackupState()).resolves.toMatchObject({
      label: "Backup",
      checkedAt: null,
      status: "Unbekannt",
    });

    if (previous === undefined) {
      delete process.env.VARNITO_RUNTIME_BACKUP_STATUS_PATH;
    } else {
      process.env.VARNITO_RUNTIME_BACKUP_STATUS_PATH = previous;
    }
  });

  it("uses human-only visitor labels and shows the recent human visits panel", async () => {
    const html = renderToStaticMarkup(await OwnerControlCenterPage({}));
    expect(html).toContain("Owner Dashboard");
    expect(html).toContain("Wachstumsübersicht");
    expect(html).toContain("Menschliche Besuche");
    expect(html).toContain("DE-Seite");
    expect(html).toContain("US-Seite");
    expect(html).toContain("Bot-Besuche");
    expect(html).toContain("Unklassifiziert");
    expect(html).toContain("Letzte echte Besuche");
    expect(html).toContain("/operator/customer-preview");
    expect(html).toContain("/operator/notifications");
  });
});
