import { NextResponse } from "next/server";
import Stripe from "stripe";

import { getMobileAuthenticatedUser } from "@/app/api/mobile/_access";
import { isPrimaryOwnerOperatorAccount } from "@/features/auth/primary-account";
import { loadServerEnv } from "@/shared/config/env";
import { createStripeServerClient } from "@/shared/lib/stripe/server";
import { createSupabaseServiceRoleClient } from "@/shared/lib/supabase/server";

export const runtime = "nodejs";

type Period = "today" | "7d" | "30d" | "month" | "all";
type CurrencyTotals = { eur: number; usd: number };
type CompanyRow = {
  id: string;
  name: string;
  email: string;
  website_url: string | null;
  timezone: string | null;
  created_at: string;
  updated_at: string | null;
  deleted_at: string | null;
};
type SubscriptionRow = {
  company_id: string;
  plan: string | null;
  status: string | null;
  stripe_subscription_id: string | null;
  stripe_price_id: string | null;
  stripe_product_id: string | null;
  trial_started_at: string | null;
  trial_ends_at: string | null;
  canceled_at: string | null;
  cancel_at_period_end: boolean | null;
  current_period_end: string | null;
};
type AnalyticsEventRow = {
  event_name: string;
  market: "de" | "us" | "unknown";
  occurred_at: string;
  company_id: string | null;
};
type UserRow = { default_company_id: string | null; updated_at: string | null };

const INTERNAL_OWNER_COMPANY_ID = "00000000-0000-0000-0000-000000000001";
const PAGE_SIZE = 1000;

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

type SupabasePage<T> = { data: T[] | null; error: unknown };
type RangeQuery<T> = {
  range(from: number, to: number): PromiseLike<SupabasePage<T>>;
};

const fetchAllRows = async <T>(query: RangeQuery<T>): Promise<T[]> => {
  const rows: T[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await query.range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;

    const page = Array.isArray(data) ? data : [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
    offset += PAGE_SIZE;
  }
};

const fetchAllStripePages = async <T extends { id: string }>(
  list: (params: { limit: 100; starting_after?: string }) => Promise<Stripe.ApiList<T>>,
) => {
  const rows: T[] = [];
  let startingAfter: string | undefined;

  while (true) {
    const page = await list({ limit: 100, ...(startingAfter ? { starting_after: startingAfter } : {}) });
    rows.push(...page.data);
    if (!page.has_more) return rows;

    const lastId = page.data.at(-1)?.id;
    if (!lastId) throw new Error("Stripe returned another page without a pagination cursor.");
    startingAfter = lastId;
  }
};

const fetchAllInvoicePayments = async (stripe: Stripe, invoice: Stripe.Invoice) => {
  const firstPage = invoice.payments;
  if (!firstPage) {
    return fetchAllStripePages((params) =>
      stripe.invoicePayments.list({ ...params, invoice: invoice.id }),
    );
  }

  const payments = [...firstPage.data];
  let startingAfter = firstPage.data.at(-1)?.id;
  while (firstPage.has_more) {
    if (!startingAfter) throw new Error("Stripe returned invoice payments without a pagination cursor.");
    const page = await stripe.invoicePayments.list({
      invoice: invoice.id,
      limit: 100,
      starting_after: startingAfter,
    });
    payments.push(...page.data);
    if (!page.has_more) break;
    startingAfter = page.data.at(-1)?.id;
  }
  return payments;
};

const getInvoicePaymentReferenceIds = (payment: Stripe.InvoicePayment) => {
  const charge = payment.payment.charge;
  const paymentIntent = payment.payment.payment_intent;
  return [
    typeof charge === "string" ? charge : charge?.id,
    typeof paymentIntent === "string" ? paymentIntent : paymentIntent?.id,
  ].filter((id): id is string => Boolean(id));
};

const isInPeriod = (timestamp: number | null, periodStart: Date | null) =>
  timestamp !== null && (periodStart === null || timestamp >= Math.floor(periodStart.getTime() / 1000));

const addCurrencyAmount = (totals: CurrencyTotals, currency: string, amount: number) => {
  const normalizedCurrency = currency.toLowerCase();
  if (normalizedCurrency === "eur") {
    totals.eur += amount;
    return true;
  }
  if (normalizedCurrency === "usd") {
    totals.usd += amount;
    return true;
  }
  return false;
};

const getSubscriptionIdFromInvoice = (invoice: Stripe.Invoice) => {
  const subscription = invoice.parent?.subscription_details?.subscription;
  return typeof subscription === "string" ? subscription : subscription?.id ?? null;
};

const getProductIdFromPrice = (price: Stripe.Price) =>
  typeof price.product === "string" ? price.product : price.product.id;

const intervalMonths = (price: Stripe.Price) => {
  const recurring = price.recurring;
  if (!recurring) return null;
  const count = recurring.interval_count || 1;

  switch (recurring.interval) {
    case "month":
      return count;
    case "year":
      return count * 12;
    case "week":
      return (count * 12) / 52;
    case "day":
      return (count * 12) / 365;
    default:
      return null;
  }
};

const calculateMrr = (
  subscriptions: Stripe.Subscription[],
  storedSubscriptions: Array<{
    stripe_subscription_id: string | null;
    stripe_product_id: string | null;
    stripe_price_id: string | null;
    plan: string | null;
  }>,
  now: Date,
) => {
  const storedByStripeId = new Map(
    storedSubscriptions
      .filter((row) => row.plan === "pro" && row.stripe_subscription_id)
      .map((row) => [row.stripe_subscription_id as string, row]),
  );
  const totals: CurrencyTotals = { eur: 0, usd: 0 };
  let available = true;

  for (const subscription of subscriptions) {
    const stored = storedByStripeId.get(subscription.id);
    if (!stored) continue;

    const monthlyByCurrency: CurrencyTotals = { eur: 0, usd: 0 };
    let recognizedItems = 0;

    for (const item of subscription.items.data) {
      if (getProductIdFromPrice(item.price) !== stored.stripe_product_id) continue;
      if (stored.stripe_price_id && item.price.id !== stored.stripe_price_id) continue;

      const months = intervalMonths(item.price);
      if (months === null || item.price.unit_amount === null) {
        available = false;
        continue;
      }

      const amount = (item.price.unit_amount * (item.quantity ?? 1)) / months;
      if (!addCurrencyAmount(monthlyByCurrency, item.price.currency, amount)) {
        available = false;
        continue;
      }
      recognizedItems += 1;
    }

    if (recognizedItems === 0) {
      available = false;
      continue;
    }

    const activeDiscounts: Array<{ discount: Stripe.Discount; coupon: Stripe.Coupon }> = [];
    for (const discount of subscription.discounts) {
      if (typeof discount === "string" || discount.subscription_item) {
        available = false;
        continue;
      }

      const coupon = discount.source.coupon;
      if (typeof coupon === "string" || !coupon) {
        available = false;
        continue;
      }
      if (coupon.duration === "once" || (discount.end !== null && discount.end <= Math.floor(now.getTime() / 1000))) {
        continue;
      }
      activeDiscounts.push({ discount, coupon });
    }

    for (const { coupon } of activeDiscounts) {
      if (coupon.percent_off !== null) {
        const factor = Math.max(0, 1 - coupon.percent_off / 100);
        monthlyByCurrency.eur *= factor;
        monthlyByCurrency.usd *= factor;
      } else if (coupon.amount_off !== null) {
        const currency = coupon.currency?.toLowerCase();
        const itemIntervals = new Set(subscription.items.data.map((item) => intervalMonths(item.price)));
        if (itemIntervals.size !== 1) {
          available = false;
          continue;
        }
        const months = [...itemIntervals][0];
        if (!months || !currency) {
          available = false;
        } else if (currency === "eur") {
          monthlyByCurrency.eur = Math.max(0, monthlyByCurrency.eur - coupon.amount_off / months);
        } else if (currency === "usd") {
          monthlyByCurrency.usd = Math.max(0, monthlyByCurrency.usd - coupon.amount_off / months);
        } else {
          available = false;
        }
      } else {
        available = false;
      }
    }

    totals.eur += monthlyByCurrency.eur;
    totals.usd += monthlyByCurrency.usd;
  }

  return available
    ? { eur: Math.round(totals.eur), usd: Math.round(totals.usd) }
    : null;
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
  const analyticsEnabled = loadServerEnv().analyticsEventsEnabled;

  const companiesQuery = supabase
    .from("companies")
    .select("id, name, email, website_url, timezone, created_at, updated_at, deleted_at")
    .neq("id", INTERNAL_OWNER_COMPANY_ID)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  const subscriptionsQuery = supabase
    .from("subscriptions")
    .select("company_id, plan, status, stripe_subscription_id, stripe_price_id, stripe_product_id, trial_started_at, trial_ends_at, canceled_at, cancel_at_period_end, current_period_end")
    .neq("company_id", INTERNAL_OWNER_COMPANY_ID);
  const analyticsQuery = supabase
    .from("analytics_events")
    .select("event_name, market, occurred_at, company_id")
    .order("occurred_at", { ascending: false });
  const usersQuery = supabase
    .from("users")
    .select("default_company_id, updated_at")
    .not("default_company_id", "is", null);

  const boundedAnalyticsQuery = periodIso
    ? analyticsQuery.gte("occurred_at", periodIso)
    : analyticsQuery;
  let companies: CompanyRow[];
  let subscriptions: SubscriptionRow[];
  let analyticsEvents: AnalyticsEventRow[];
  let users: UserRow[];
  try {
    [companies, subscriptions, analyticsEvents, users] = await Promise.all([
      fetchAllRows<CompanyRow>(companiesQuery),
      fetchAllRows<SubscriptionRow>(subscriptionsQuery),
      fetchAllRows<AnalyticsEventRow>(boundedAnalyticsQuery),
      fetchAllRows<UserRow>(usersQuery),
    ]);
  } catch {
    return jsonResponse({ ok: false, message: "Owner-Dashboarddaten konnten nicht geladen werden." }, 500);
  }

  const companyIds = new Set(companies.map((company) => company.id));
  const validSubscriptions = subscriptions.filter((subscription) => companyIds.has(subscription.company_id));
  const subscriptionByCompany = new Map(
    validSubscriptions.map((subscription) => [subscription.company_id, subscription]),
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
      accountStatus: "active",
      trialStartedAt: subscription?.trial_started_at ?? null,
      trialEndsAt,
      remainingTrialDays: getRemainingTrialDays(trialEndsAt, now),
      subscriptionStatus: subscription?.status ?? "inactive",
      paymentStatus:
        subscription?.status === "active"
          ? "paid"
          : subscription?.status === "past_due" || subscription?.status === "unpaid"
            ? "past_due"
            : subscription?.status === "trialing" && Date.parse(trialEndsAt ?? "") > now.getTime()
              ? "trial"
              : "none",
      lastActivityAt: lastActivityByCompany.get(company.id) ?? company.updated_at ?? company.created_at,
      isCanceled: Boolean(subscription?.cancel_at_period_end || subscription?.canceled_at),
    };
  });

  const countEvent = (name: string) => analyticsEvents.filter((event) => event.event_name === name).length;
  const countDistinctCompanyEvents = (name: string) => new Set(
    analyticsEvents
      .filter((event) => event.event_name === name && event.company_id)
      .map((event) => event.company_id),
  ).size;

  const analytics = {
    available: analyticsEnabled,
    period,
    visitorCount: analyticsEnabled ? countEvent("visitor") : null,
    pageViews: null as number | null,
    demoCalls: analyticsEnabled ? countEvent("demo_opened") : null,
    registrationsStarted: analyticsEnabled ? countEvent("registration_started") : null,
    registrationsCompleted: analyticsEnabled ? countEvent("registration_completed") : null,
    trialsStarted: analyticsEnabled ? countDistinctCompanyEvents("trial_started") : null,
    checkoutCalls: analyticsEnabled ? countEvent("billing_checkout_started") : null,
    successfulSubscriptions: analyticsEnabled ? countDistinctCompanyEvents("paid_customer") : null,
    visitorSources: null as null,
  };

  const trialCohort = validSubscriptions.filter((subscription) => {
    if (!subscription.trial_started_at) return false;
    const startedAt = Date.parse(subscription.trial_started_at);
    return Number.isFinite(startedAt) && (!periodStart || startedAt >= periodStart.getTime());
  });
  let trialToPayingConversion: number | null = null;

  const activeTrials = validSubscriptions.filter((subscription) =>
    subscription.status === "trialing" &&
    Date.parse(subscription.trial_ends_at ?? "") > now.getTime(),
  ).length;
  const expiredTrials = validSubscriptions.filter((subscription) =>
    subscription.status === "trialing" &&
    Number.isFinite(Date.parse(subscription.trial_ends_at ?? "")) &&
    Date.parse(subscription.trial_ends_at ?? "") <= now.getTime(),
  ).length;
  const canceledSubscriptions = validSubscriptions.filter((subscription) =>
    subscription.status === "canceled" || Boolean(subscription.cancel_at_period_end),
  ).length;
  const registrationsInPeriod = periodStart
    ? companies.filter((company) => Date.parse(company.created_at) >= periodStart.getTime()).length
    : companies.length;

  let stripeStatus: "available" | "unavailable" = "unavailable";
  let payingCustomers: number | null = null;
  let activeStripeSubscriptions: number | null = null;
  let mrrMinor: CurrencyTotals | null = null;
  let grossPaymentsMinor: CurrencyTotals | null = null;
  let netRevenueMinor: CurrencyTotals | null = null;

  try {
    const stripe = createStripeServerClient();
    const [liveSubscriptions, invoices, refunds] = await Promise.all([
      fetchAllStripePages((params) => stripe.subscriptions.list({
        ...params,
        status: "active",
        expand: ["data.discounts.source.coupon"],
      })),
      fetchAllStripePages((params) => stripe.invoices.list(params)),
      fetchAllStripePages((params) => stripe.refunds.list({
        ...params,
        ...(periodStart ? { created: { gte: Math.floor(periodStart.getTime() / 1000) } } : {}),
      })),
    ]);

    const expectedProducts = new Set(
      validSubscriptions
        .filter((subscription) => subscription.plan === "pro" && subscription.stripe_product_id)
        .map((subscription) => subscription.stripe_product_id),
    );
    const expectedPriceIds = new Set(
      validSubscriptions
        .filter((subscription) => subscription.plan === "pro" && subscription.stripe_price_id)
        .map((subscription) => subscription.stripe_price_id),
    );
    const recognizedSubscriptions = liveSubscriptions.filter((subscription) =>
      subscription.items.data.some((item) =>
        expectedProducts.has(getProductIdFromPrice(item.price)) ||
        expectedPriceIds.has(item.price.id),
      ),
    );
    const calculatedMrr = calculateMrr(recognizedSubscriptions, validSubscriptions, now);
    const knownVarnitoSubscriptionIds = new Set(
      validSubscriptions
        .filter((subscription) => subscription.plan === "pro" && subscription.stripe_subscription_id)
        .map((subscription) => subscription.stripe_subscription_id),
    );
    const trialByStripeSubscriptionId = new Map<
      string,
      { companyId: string; startedAt: number }
    >();
    for (const subscription of trialCohort) {
      if (!subscription.stripe_subscription_id || !subscription.trial_started_at) continue;
      trialByStripeSubscriptionId.set(subscription.stripe_subscription_id, {
        companyId: subscription.company_id,
        startedAt: Date.parse(subscription.trial_started_at),
      });
    }
    const varnitoInvoices = invoices.filter((invoice) => {
      const subscriptionId = getSubscriptionIdFromInvoice(invoice);
      return subscriptionId !== null &&
        knownVarnitoSubscriptionIds.has(subscriptionId);
    });
    const succeededRefunds = refunds.filter((refund) => refund.status === "succeeded");
    const invoicePayments = await Promise.all(varnitoInvoices.map((invoice) =>
      fetchAllInvoicePayments(stripe, invoice),
    ));
    const paymentReferenceToCurrency = new Map<string, string>();
    const grossTotals: CurrencyTotals = { eur: 0, usd: 0 };
    let grossAvailable = true;
    let netAvailable = true;
    const convertedCompanies = new Set<string>();

    for (let index = 0; index < varnitoInvoices.length; index += 1) {
      const invoice = varnitoInvoices[index];
      const subscriptionId = getSubscriptionIdFromInvoice(invoice);
      const trial = subscriptionId ? trialByStripeSubscriptionId.get(subscriptionId) : undefined;
      const payments = invoicePayments[index] ?? [];
      for (const payment of payments) {
        for (const referenceId of getInvoicePaymentReferenceIds(payment)) {
          paymentReferenceToCurrency.set(referenceId, payment.currency);
        }
      }
      if (invoice.amount_paid > 0 && payments.length === 0) {
        netAvailable = false;
        grossAvailable = false;
      }
      for (const payment of payments) {
        const referenceIds = getInvoicePaymentReferenceIds(payment);
        for (const referenceId of referenceIds) {
          paymentReferenceToCurrency.set(referenceId, payment.currency);
        }
        const paidAt = payment.status_transitions.paid_at;
        if (
          trial &&
          payment.status === "paid" &&
          payment.amount_paid !== null &&
          payment.amount_paid > 0 &&
          paidAt !== null &&
          paidAt * 1000 >= trial.startedAt
        ) {
          convertedCompanies.add(trial.companyId);
        }
        if (payment.status !== "paid" || !isInPeriod(payment.status_transitions.paid_at, periodStart)) continue;
        if (payment.amount_paid === null) {
          grossAvailable = false;
          netAvailable = false;
          continue;
        }
        if (!addCurrencyAmount(grossTotals, payment.currency, payment.amount_paid)) {
          grossAvailable = false;
          netAvailable = false;
        }
      }
    }
    trialToPayingConversion = trialCohort.length > 0
      ? Math.round((convertedCompanies.size / trialCohort.length) * 1000) / 10
      : null;

    const netTotals = { ...grossTotals };
    for (const refund of succeededRefunds) {
      const charge = refund.charge;
      const paymentIntent = refund.payment_intent;
      const referenceId =
        typeof charge === "string" ? charge
          : charge?.id ?? (typeof paymentIntent === "string" ? paymentIntent : paymentIntent?.id);
      if (!referenceId || !paymentReferenceToCurrency.has(referenceId)) continue;
      const currency = paymentReferenceToCurrency.get(referenceId) ?? refund.currency;
      if (!addCurrencyAmount(netTotals, currency, -refund.amount)) {
        netAvailable = false;
      }
    }

    payingCustomers = new Set(recognizedSubscriptions.map((subscription) =>
      typeof subscription.customer === "string"
        ? subscription.customer
        : subscription.customer?.id ?? subscription.id,
    )).size;
    activeStripeSubscriptions = recognizedSubscriptions.length;
    mrrMinor = calculatedMrr;
    grossPaymentsMinor = grossAvailable ? grossTotals : null;
    netRevenueMinor = grossAvailable && netAvailable ? netTotals : null;
    stripeStatus = "available";
  } catch {
    console.error("Owner dashboard Stripe metrics are unavailable.");
  }

  return jsonResponse({
    ok: true,
    data: {
      period,
      overview: {
        registeredCompanies: customers.length,
        activeTrials,
        expiredTrials,
        payingCustomers,
        activeSubscriptions: activeStripeSubscriptions,
        canceledSubscriptions,
        mrrMinor,
        grossPaymentsMinor,
        netRevenueMinor,
        newRegistrations: registrationsInPeriod,
        trialToPayingCohortSize: trialCohort.length,
        trialToPayingConversion,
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
