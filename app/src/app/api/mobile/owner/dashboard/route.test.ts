import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  isPrimaryOwner: vi.fn(),
  loadServerEnv: vi.fn(),
  createStripe: vi.fn(),
  rows: {} as Record<string, unknown[]>,
  ranges: [] as Array<{ table: string; from: number; to: number }>,
}));

vi.mock("@/app/api/mobile/_access", () => ({
  getMobileAuthenticatedUser: mocks.user,
}));
vi.mock("@/features/auth/primary-account", () => ({
  isPrimaryOwnerOperatorAccount: mocks.isPrimaryOwner,
}));
vi.mock("@/shared/config/env", () => ({
  loadServerEnv: mocks.loadServerEnv,
}));
vi.mock("@/shared/lib/stripe/server", () => ({
  createStripeServerClient: mocks.createStripe,
}));
vi.mock("@/shared/lib/supabase/server", () => ({
  createSupabaseServiceRoleClient: () => ({
    from: (table: string) => {
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
      const query = {
        select: () => query,
      neq: (column: string, value: unknown) => {
        filters.push((row) => row[column] !== value);
        return query;
      },
      is: (column: string, value: unknown) => {
        filters.push((row) => row[column] === value);
        return query;
      },
      not: (column: string, operator: string, value: unknown) => {
        if (operator === "is") filters.push((row) => row[column] !== value);
        return query;
      },
        order: () => query,
      gte: (column: string, value: string) => {
        filters.push((row) => String(row[column]) >= value);
        return query;
      },
      eq: (column: string, value: unknown) => {
        filters.push((row) => row[column] === value);
        return query;
      },
        range: async (from: number, to: number) => {
          mocks.ranges.push({ table, from, to });
        const rows = (mocks.rows[table] ?? []).filter((row) =>
          filters.every((filter) => filter(row as Record<string, unknown>)),
        );
        return { data: rows.slice(from, to + 1), error: null };
        },
      };
      return query;
    },
  }),
}));

import { GET } from "./route";

const now = Date.now();
const ago = (days: number) => new Date(now - days * 24 * 60 * 60 * 1000).toISOString();
const inDays = (days: number) => new Date(now + days * 24 * 60 * 60 * 1000).toISOString();
const makeCompany = (id: string) => ({
  id,
  name: `Company ${id}`,
  email: `${id}@example.com`,
  website_url: null,
  timezone: "Europe/Berlin",
  created_at: ago(40),
  updated_at: ago(1),
  deleted_at: null,
});
const makeSubscription = ({
  companyId,
  status,
  trialStartedAt,
  trialEndsAt,
  stripeSubscriptionId = null,
  stripeProductId = null,
  stripePriceId = null,
}: {
  companyId: string;
  status: string;
  trialStartedAt: string | null;
  trialEndsAt: string | null;
  stripeSubscriptionId?: string | null;
  stripeProductId?: string | null;
  stripePriceId?: string | null;
}) => ({
  company_id: companyId,
  plan: stripeSubscriptionId ? "pro" : "free",
  status,
  stripe_subscription_id: stripeSubscriptionId,
  stripe_product_id: stripeProductId,
  stripe_price_id: stripePriceId,
  trial_started_at: trialStartedAt,
  trial_ends_at: trialEndsAt,
  canceled_at: null,
  cancel_at_period_end: false,
  current_period_end: null,
});
const stripePage = <T extends { id: string }>(data: T[]) => ({
  data,
  has_more: false,
});
const stripe = {
  subscriptions: { list: vi.fn() },
  invoices: { list: vi.fn() },
  invoicePayments: { list: vi.fn() },
  refunds: { list: vi.fn() },
};

const request = (period = "30d") => new Request(`https://app.example/api/mobile/owner/dashboard?period=${period}`);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rows = {
    companies: [],
    subscriptions: [],
    analytics_events: [],
    users: [],
  };
  mocks.ranges = [];
  mocks.user.mockResolvedValue({ id: "owner-id", email: "owner@example.com" });
  mocks.isPrimaryOwner.mockReturnValue(true);
  mocks.loadServerEnv.mockReturnValue({ analyticsEventsEnabled: true });
  stripe.subscriptions.list.mockResolvedValue(stripePage([]));
  stripe.invoices.list.mockResolvedValue(stripePage([]));
  stripe.invoicePayments.list.mockResolvedValue(stripePage([]));
  stripe.refunds.list.mockResolvedValue(stripePage([]));
  mocks.createStripe.mockReturnValue(stripe);
});

describe("mobile owner dashboard API", () => {
  it("allows the primary owner and returns the dashboard payload", async () => {
    mocks.rows.companies = [makeCompany("customer-1")];
    const response = await GET(request());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ok: true,
      data: {
        overview: { registeredCompanies: 1, trialToPayingConversion: null },
        customers: [{ id: "customer-1" }],
      },
    });
  });

  it("denies authenticated accounts without primary-owner access before loading data", async () => {
    mocks.isPrimaryOwner.mockReturnValue(false);

    const response = await GET(request());

    expect(response.status).toBe(403);
    expect(mocks.createStripe).not.toHaveBeenCalled();
    expect(mocks.ranges).toHaveLength(0);
  });

  it("uses a distinct trial-start cohort, canonical analytics events, and paid amounts after refunds", async () => {
    mocks.rows.companies = [
      "paid",
      "active-trial",
      "expired-trial",
      "canceled-converted",
      "active-without-payment",
      "annual",
    ].map(makeCompany);
    mocks.rows.subscriptions = [
      makeSubscription({
        companyId: "paid",
        status: "active",
        trialStartedAt: ago(10),
        trialEndsAt: ago(1),
        stripeSubscriptionId: "sub-1",
        stripeProductId: "prod-varnito",
        stripePriceId: "price-monthly",
      }),
      makeSubscription({
        companyId: "active-trial",
        status: "trialing",
        trialStartedAt: ago(15),
        trialEndsAt: inDays(15),
      }),
      makeSubscription({
        companyId: "active-without-payment",
        status: "active",
        trialStartedAt: ago(10),
        trialEndsAt: ago(1),
      }),
      makeSubscription({
        companyId: "expired-trial",
        status: "trialing",
        trialStartedAt: ago(20),
        trialEndsAt: ago(1),
      }),
      makeSubscription({
        companyId: "canceled-converted",
        status: "canceled",
        trialStartedAt: ago(25),
        trialEndsAt: ago(5),
        stripeSubscriptionId: "sub-canceled",
        stripeProductId: "prod-varnito",
        stripePriceId: "price-monthly",
      }),
      makeSubscription({
        companyId: "annual",
        status: "active",
        trialStartedAt: null,
        trialEndsAt: null,
        stripeSubscriptionId: "sub-annual",
        stripeProductId: "prod-varnito-us",
        stripePriceId: "price-annual",
      }),
    ];
    mocks.rows.analytics_events = [
      { event_name: "visitor", market: "de", occurred_at: ago(1), company_id: null },
      { event_name: "landing_view", market: "de", occurred_at: ago(1), company_id: null },
      { event_name: "demo_opened", market: "de", occurred_at: ago(1), company_id: null },
      { event_name: "demo_entry", market: "de", occurred_at: ago(1), company_id: null },
      { event_name: "registration_completed", market: "de", occurred_at: ago(1), company_id: null },
      { event_name: "company_created", market: "de", occurred_at: ago(1), company_id: "paid" },
      { event_name: "trial_started", market: "de", occurred_at: ago(10), company_id: "paid" },
      { event_name: "trial_started", market: "de", occurred_at: ago(10), company_id: "paid" },
      { event_name: "paid_customer", market: "de", occurred_at: ago(2), company_id: "paid" },
      { event_name: "paid_customer", market: "de", occurred_at: ago(1), company_id: "paid" },
      { event_name: "paid_customer", market: "de", occurred_at: ago(2), company_id: "canceled-converted" },
      { event_name: "paid_customer", market: "de", occurred_at: ago(1), company_id: "active-without-payment" },
    ];

    stripe.subscriptions.list.mockResolvedValue(stripePage([
      {
        id: "sub-1",
        customer: "cus-1",
        discounts: [{
          end: null,
          subscription_item: null,
          source: {
            type: "coupon",
            coupon: { duration: "forever", percent_off: 10, amount_off: null, currency: null },
          },
        }],
        items: {
          data: [{
            quantity: 1,
            price: {
              id: "price-monthly",
              product: "prod-varnito",
              currency: "eur",
              unit_amount: 29900,
              recurring: { interval: "month", interval_count: 1 },
            },
          }],
        },
      },
      {
        id: "sub-annual",
        customer: "cus-annual",
        discounts: [],
        items: {
          data: [{
            quantity: 1,
            price: {
              id: "price-annual",
              product: "prod-varnito-us",
              currency: "usd",
              unit_amount: 120000,
              recurring: { interval: "year", interval_count: 1 },
            },
          }],
        },
      },
      {
        id: "sub-unmapped-product",
        customer: "cus-external",
        discounts: [],
        items: {
          data: [{
            quantity: 1,
            price: {
              id: "price-external",
              product: "prod-external",
              currency: "eur",
              unit_amount: 9900,
              recurring: { interval: "month", interval_count: 1 },
            },
          }],
        },
      },
    ] as never));
    stripe.invoices.list.mockResolvedValue(stripePage([
      {
        id: "in-paid-this-period",
        parent: { subscription_details: { subscription: "sub-1" } },
        currency: "eur",
        amount_paid: 11960,
        status_transitions: { paid_at: Math.floor((now - 2 * 24 * 60 * 60 * 1000) / 1000) },
      },
      {
        id: "in-paid-before-period",
        parent: { subscription_details: { subscription: "sub-1" } },
        currency: "eur",
        amount_paid: 11960,
        status_transitions: { paid_at: Math.floor((now - 40 * 24 * 60 * 60 * 1000) / 1000) },
      },
      {
        id: "in-paid-canceled",
        parent: { subscription_details: { subscription: "sub-canceled" } },
        currency: "eur",
        amount_paid: 11960,
        status_transitions: { paid_at: Math.floor((now - 2 * 24 * 60 * 60 * 1000) / 1000) },
      },
    ] as never));
    stripe.invoicePayments.list.mockImplementation(({ invoice }: { invoice: string }) =>
      Promise.resolve(stripePage([{
        id: `ip-${invoice}`,
        currency: "eur",
        amount_paid: 11960,
        status: "paid",
        status_transitions: {
          paid_at: invoice === "in-paid-before-period"
            ? Math.floor((now - 40 * 24 * 60 * 60 * 1000) / 1000)
            : Math.floor((now - 2 * 24 * 60 * 60 * 1000) / 1000),
        },
        payment: {
          type: "charge",
          charge: invoice === "in-paid-before-period"
            ? "ch-earlier"
            : invoice === "in-paid-canceled"
              ? "ch-canceled"
              : "ch-current",
        },
      }] as never)),
    );
    stripe.refunds.list.mockResolvedValue(stripePage([{
      id: "re-current",
      charge: "ch-earlier",
      currency: "eur",
      amount: 1000,
      status: "succeeded",
    } as never]));

    const response = await GET(request());
    const payload = await response.json();

    expect(payload.data.overview).toMatchObject({
      activeTrials: 1,
      expiredTrials: 1,
      payingCustomers: 2,
      activeSubscriptions: 2,
      mrrMinor: { eur: 26910, usd: 10000 },
      grossPaymentsMinor: { eur: 23920, usd: 0 },
      netRevenueMinor: { eur: 22920, usd: 0 },
      trialToPayingCohortSize: 5,
      trialToPayingConversion: 40,
    });
    expect(payload.data.analytics).toMatchObject({
      visitorCount: 1,
      pageViews: null,
      demoCalls: 1,
      registrationsCompleted: 1,
      trialsStarted: 1,
      successfulSubscriptions: 3,
    });
  });

  it("marks every Stripe-backed metric unavailable after a Stripe failure", async () => {
    mocks.rows.companies = [makeCompany("customer-1")];
    mocks.rows.subscriptions = [
      makeSubscription({
        companyId: "customer-1",
        status: "trialing",
        trialStartedAt: ago(10),
        trialEndsAt: inDays(10),
      }),
    ];
    stripe.subscriptions.list.mockRejectedValue(new Error("Stripe unavailable"));

    const response = await GET(request());
    const { data } = await response.json();

    expect(data.dataSources.stripe).toBe("unavailable");
    expect(data.overview).toMatchObject({
      payingCustomers: null,
      activeSubscriptions: null,
      mrrMinor: null,
      grossPaymentsMinor: null,
      netRevenueMinor: null,
      trialToPayingConversion: null,
    });
  });

  it("reads every Supabase page instead of silently truncating dashboard rows", async () => {
    mocks.rows.companies = Array.from({ length: 1001 }, (_, index) => makeCompany(`customer-${index}`));

    const response = await GET(request("all"));
    const { data } = await response.json();

    expect(data.overview.registeredCompanies).toBe(1001);
    expect(mocks.ranges.filter((range) => range.table === "companies")).toEqual([
      { table: "companies", from: 0, to: 999 },
      { table: "companies", from: 1000, to: 1999 },
    ]);
  });
});
