import { NextResponse } from "next/server";
import Stripe from "stripe";

import { getMobileAuthenticatedUser } from "@/app/api/mobile/_access";
import { isPrimaryOwnerOperatorAccount } from "@/features/auth/primary-account";
import { loadServerEnv } from "@/shared/config/env";
import { createStripeServerClient } from "@/shared/lib/stripe/server";
import { createSupabaseServiceRoleClient } from "@/shared/lib/supabase/server";

export const runtime = "nodejs";

type Period = "today" | "7d" | "30d" | "month" | "all";

const INTERNAL_OWNER_COMPANY_ID = "00000000-0000-0000-0000-000000000001";

const jsonResponse = (body: object, status: number) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

const getPeriod = (value: string | null): Period => {
  if (value === "today" || value === "7d" || value === "30d" || value === "month" || value === "all") {
    return value;
  }
  return "30d";
};

const getPeriodStart = (period: Period, now = new Date()) => {
  if (period === "all") return null;
  if (period === "today") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return start;
  }
  if (period === "month") {
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }
  const days = period === "7d" ? 7 : 30;
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
};

const getRemainingTrialDays = (trialEnd: string | null, now: Date) => {
  if (!trialEnd) return null;
  const end = Date.parse(trialEnd);
  if (!Number.isFinite(end)) return null;
  return Math.max(0, Math.ceil((end - now.getTime()) / (24 * 60 * 60 * 1000)));
};

const inferMarket = (timezone: string | null, analyticsMarket: "de" | "us" | "unknown") => {
  if (analyticsMarket !== "unknown") return analyticsMarket;
  if (timezone?.startsWith("America/")) return "us";
  if (timezone?.startsWith("Europe/")) return "de";
  return "unknown";
};

const fetchAllPaidInvoices = async (stripe: Stripe, periodStart: Date | null) => {
  const result: Stripe.Invoice[] = [];
  let hasMore = true;
  let startingAfter: string | undefined;

  while (hasMore) {
    const page = await stripe.invoices.list({
      status: "paid",
      limit: 100,
      ...(startingAfter ? { starting_after: startingAfter } : {}),
      ...(periodStart ? { created: { gte: Math.floor(periodStart.getTime() / 1000) } } : {}),
    });
    result.push(...page.data);
    hasMore = page.has_more;
    startingAfter = page.data.at(-1)?.id;
  }

  return result;
};

const fetchAllActiveSubscriptions = async (stripe: Stripe) => {
  const result: Stripe.Subscription[] = [];
  let hasMore = true;
  let startingAfter: string | undefined;

  while (hasMore) {
    const page = await stripe.subscriptions.list({
      status: "active",
      limit: 100,
      ...(startingAfter ? { starting_after: startingAfter } : {}),
    });
    result.push(...page.data);
    hasMore = page.has_more;
    startingAfter = page.data.at(-1)?.id;
  }

  return result;
};

export async function GET(request: Request) {
  const user = await getMobileAuthenticatedUser(request);
  if (!user) {
    return jsonResponse({ ok: false, message: "Nicht angemeldet." }, 401);
  }
  if (!isPrimaryOwnerOperatorAccount(user.email)) {
    return jsonResponse({ ok: false, message: "Keine Owner-Berechtigung." }, 403);
  }

  const supabase = createSupabaseServiceRoleClient();
  const url = new URL(request.url);
  const period = getPeriod(url.searchParams.get("period"));
  const now = new Date();
  const periodStart = getPeriodStart(period, now);
  const periodIso = periodStart?.toISOString() ?? null;

  const [
    companiesResult,
    subscriptionsResult,
    analyticsResult,
    usersResult,
  ] = await Promise.all([
    supabase
      .from("companies")
      .select("id, name, email, website_url, timezone, created_at, updated_at, deleted_at")
      .neq("id", INTERNAL_OWNER_COMPANY_ID)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("subscriptions")
      .select("company_id, status, stripe_subscription_id, stripe_price_id, trial_started_at, trial_ends_at, canceled_at, cancel_at_period_end, current_period_end")
      .neq("company_id", INTERNAL_OWNER_COMPANY_ID),
    periodIso
      ? supabase
          .from("analytics_events")
          .select("event_name, market, occurred_at, company_id")
          .gte("occurred_at", periodIso)
          .order("occurred_at", { ascending: false })
          .limit(10000)
      : supabase
          .from("analytics_events")
          .select("event_name, market, occurred_at, company_id")
          .order("occurred_at", { ascending: false })
          .limit(10000),
    supabase
      .from("users")
      .select("default_company_id, updated_at")
      .not("default_company_id", "is", null),
  ]);

  if (companiesResult.error || subscriptionsResult.error || analyticsResult.error || usersResult.error) {
    return jsonResponse({ ok: false, message: "Owner-Dashboarddaten konnten nicht geladen werden." }, 500);
  }

  const companies = companiesResult.data ?? [];
  const subscriptions = subscriptionsResult.data ?? [];
  const analyticsEvents = analyticsResult.data ?? [];
  const users = usersResult.data ?? [];

  const subscriptionByCompany = new Map(
    subscriptions.map((subscription) => [subscription.company_id, subscription]),
  );
  const latestMarketByCompany = new Map<string, "de" | "us" | "unknown">();
  for (const event of analyticsEvents) {
    if (!event.company_id || latestMarketByCompany.has(event.company_id)) continue;
    if (event.market === "de" || event.market === "us") {
      latestMarketByCompany.set(event.company_id, event.market);
    }
  }

  const lastActivityByCompany = new Map<string, string>();
  for (const userRow of users) {
    if (!userRow.default_company_id || !userRow.updated_at) continue;
    const previous = lastActivityByCompany.get(userRow.default_company_id);
    if (!previous || Date.parse(userRow.updated_at) > Date.parse(previous)) {
      lastActivityByCompany.set(userRow.default_company_id, userRow.updated_at);
    }
  }

  const customers = companies.map((company) => {
    const subscription = subscriptionByCompany.get(company.id);
    const market = inferMarket(company.timezone, latestMarketByCompany.get(company.id) ?? "unknown");
    const trialEndsAt = subscription?.trial_ends_at ?? null;
    return {
      id: company.id,
      name: company.name,
      website: company.website_url,
      contactEmail: company.email,
      market,
      registeredAt: company.created_at,
      accountStatus: company.deleted_at ? "deleted" : "active",
      trialStartedAt: subscription?.trial_started_at ?? null,
      trialEndsAt,
      remainingTrialDays: getRemainingTrialDays(trialEndsAt, now),
      subscriptionStatus: subscription?.status ?? "inactive",
      paymentStatus:
        subscription?.status === "active"
          ? "paid"
          : subscription?.status === "past_due" || subscription?.status === "unpaid"
            ? "past_due"
            : subscription?.status === "trialing"
              ? "trial"
              : "none",
      lastActivityAt: lastActivityByCompany.get(company.id) ?? company.updated_at ?? company.created_at,
      isCanceled: Boolean(subscription?.cancel_at_period_end || subscription?.canceled_at),
    };
  });

  const countEvent = (name: string) => analyticsEvents.filter((event) => event.event_name === name).length;
  const siteVisitors = countEvent("visitor") + countEvent("landing_view");
  const demoCalls = countEvent("demo_opened") + countEvent("demo_entry");
  const registrationsStarted = countEvent("registration_started");
  const registrationsCompleted = countEvent("registration_completed") + countEvent("company_created");
  const trialsStarted = countEvent("trial_started");
  const checkoutCalls = countEvent("billing_checkout_started");
  const successfulSubscriptions = countEvent("paid_customer");

  const analytics = {
    available: loadServerEnv().analyticsEventsEnabled,
    period,
    visitorCount: loadServerEnv().analyticsEventsEnabled ? siteVisitors : null,
    pageViews: loadServerEnv().analyticsEventsEnabled ? countEvent("landing_view") : null,
    demoCalls: loadServerEnv().analyticsEventsEnabled ? demoCalls : null,
    registrationsStarted: loadServerEnv().analyticsEventsEnabled ? registrationsStarted : null,
    registrationsCompleted: loadServerEnv().analyticsEventsEnabled ? registrationsCompleted : null,
    trialsStarted: loadServerEnv().analyticsEventsEnabled ? trialsStarted : null,
    checkoutCalls: loadServerEnv().analyticsEventsEnabled ? checkoutCalls : null,
    successfulSubscriptions: loadServerEnv().analyticsEventsEnabled ? successfulSubscriptions : null,
    visitorSources: null as null,
  };

  let stripeStatus: "available" | "unavailable" = "unavailable";
  const mrr = { eur: 0, usd: 0 };
  const collectedPayments = { eur: 0, usd: 0 };
  let activeStripeSubscriptions = 0;
  let canceledSubscriptions = subscriptions.filter((subscription) =>
    subscription.status === "canceled" || Boolean(subscription.cancel_at_period_end),
  ).length;

  try {
    const stripe = createStripeServerClient();
    stripeStatus = "available";
    const [liveSubscriptions, paidInvoices] = await Promise.all([
      fetchAllActiveSubscriptions(stripe),
      fetchAllPaidInvoices(stripe, periodStart),
    ]);

    activeStripeSubscriptions = liveSubscriptions.length;
    canceledSubscriptions = subscriptions.filter((subscription) =>
      subscription.status === "canceled" || Boolean(subscription.cancel_at_period_end),
    ).length;

    for (const subscription of liveSubscriptions) {
      for (const item of subscription.items.data) {
        if (item.price.recurring?.interval !== "month") continue;
        const amount = (item.price.unit_amount ?? 0) * (item.quantity ?? 1);
        if (item.price.currency === "eur") mrr.eur += amount;
        if (item.price.currency === "usd") mrr.usd += amount;
      }
    }

    for (const invoice of paidInvoices) {
      const currency = invoice.currency?.toLowerCase();
      const amount = invoice.amount_paid ?? 0;
      if (currency === "eur") collectedPayments.eur += amount;
      if (currency === "usd") collectedPayments.usd += amount;
    }
  } catch {
    stripeStatus = "unavailable";
  }

  const trialCustomers = subscriptions.filter((subscription) => subscription.status === "trialing").length;
  const payingCustomers = activeStripeSubscriptions;
  const allRegistered = customers.length;
  const expiredTrials = customers.filter((customer) =>
    customer.subscriptionStatus === "trialing" &&
    customer.remainingTrialDays === 0,
  ).length;

  const registrationsInPeriod = periodIso
    ? companies.filter((company) => Date.parse(company.created_at) >= Date.parse(periodIso)).length
    : allRegistered;

  return jsonResponse({
    ok: true,
    data: {
      period,
      overview: {
        registeredCompanies: allRegistered,
        activeTrials: trialCustomers,
        expiredTrials,
        payingCustomers,
        activeSubscriptions: activeStripeSubscriptions,
        canceledSubscriptions,
        mrrMinor: { eur: mrr.eur, usd: mrr.usd },
        collectedPaymentsMinor: { eur: collectedPayments.eur, usd: collectedPayments.usd },
        newRegistrations: registrationsInPeriod,
        trialToPayingConversion:
          trialCustomers > 0 ? Math.round((payingCustomers / trialCustomers) * 1000) / 10 : null,
      },
      customers,
      analytics,
      dataSources: {
        supabase: "available",
        stripe: stripeStatus,
        posthog: "unavailable",
        heycatch: "unavailable",
      },
    },
  }, 200);
}
