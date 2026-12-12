import { readFile } from "node:fs/promises";

import {
  buildGrowthSummary,
  GROWTH_ANALYTICS_V1_START_AT,
  getGrowthMonthRange,
  getMonthKeyInBerlin,
  normalizeGrowthSource,
  type GrowthSource,
  type GrowthSummary,
} from "@/features/analytics/growth";
import {
  filterExternalBusinessCompany,
  INTERNAL_OWNER_COMPANY_ID,
  isInternalOwnerCompany,
} from "@/features/operator/internal-company";
import { createSupabaseServiceRoleClient } from "@/shared/lib/supabase/server";

const BACKUP_STATUS_PATH = process.env.VARNITO_RUNTIME_BACKUP_STATUS_PATH ?? "/app/runtime/backup-status.json";
const EXPECTED_BACKUP_INTERVAL_MS = 8 * 24 * 60 * 60 * 1000;
const ANALYTICS_EVENT_PAGE_SIZE = 1000;

type AnalyticsQueryPageResult<T> = {
  data: T[] | null;
  error: unknown;
};

type AnalyticsQueryRangeOptions = {
  foreignTable?: string;
  referencedTable?: string;
};

type AnalyticsEventQuery<T> = {
  range: (
    from: number,
    to: number,
    options?: AnalyticsQueryRangeOptions,
  ) => PromiseLike<AnalyticsQueryPageResult<T>>;
};

export const fetchAllAnalyticsEventsForQuery = async <T>(query: AnalyticsEventQuery<T>): Promise<T[]> => {
  const rows: T[] = [];
  let offset = 0;

  while (true) {
    const response = await query.range(offset, offset + ANALYTICS_EVENT_PAGE_SIZE - 1);
    const { data, error } = response ?? {};

    if (error) {
      throw error;
    }

    const pageRows = Array.isArray(data) ? data : [];
    rows.push(...pageRows);

    if (pageRows.length < ANALYTICS_EVENT_PAGE_SIZE) {
      break;
    }

    offset += ANALYTICS_EVENT_PAGE_SIZE;
  }

  return rows;
};

export const parseBackupStatusFile = (raw: string | null): {
  lastSuccessfulBackupAt: string | null;
  version: string | null;
} => {
  if (!raw || !raw.trim()) {
    return {
      lastSuccessfulBackupAt: null,
      version: null,
    };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<{
      lastSuccessfulBackupAt?: unknown;
      version?: unknown;
    }>;

    const lastSuccessfulBackupAt = typeof parsed.lastSuccessfulBackupAt === "string"
      ? parsed.lastSuccessfulBackupAt.trim() || null
      : null;
    const version = typeof parsed.version === "string"
      ? parsed.version.trim() || null
      : null;

    return {
      lastSuccessfulBackupAt: normalizeBackupTimestamp(lastSuccessfulBackupAt),
      version,
    };
  } catch {
    return {
      lastSuccessfulBackupAt: null,
      version: null,
    };
  }
};

export const normalizeBackupTimestamp = (value?: string | null): string | null => {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const underscoreMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})_(\d{2})-(\d{2})-(\d{2})$/);
  if (underscoreMatch) {
    const [, year, month, day, hour, minute, second] = underscoreMatch;
    const iso = `${year}-${month}-${day}T${hour}:${minute}:${second}.000Z`;
    const parsed = new Date(iso);
    return Number.isNaN(parsed.getTime()) ? null : iso;
  }

  const dateOnlyMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    const iso = `${year}-${month}-${day}T00:00:00.000Z`;
    const parsed = new Date(iso);
    return Number.isNaN(parsed.getTime()) ? null : iso;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
};

export const deriveBackupStatus = (value?: string | null): "Aktuell" | "Überfällig" | "Unbekannt" => {
  const normalized = normalizeBackupTimestamp(value);
  if (!normalized) {
    return "Unbekannt";
  }

  const timestamp = new Date(normalized);
  if (Number.isNaN(timestamp.getTime())) {
    return "Unbekannt";
  }

  const ageMs = Date.now() - timestamp.getTime();
  return ageMs <= EXPECTED_BACKUP_INTERVAL_MS ? "Aktuell" : "Überfällig";
};

const readRuntimeBackupStatus = async (): Promise<{ lastSuccessfulBackupAt: string | null; version: string | null }> => {
  try {
    const raw = await readFile(BACKUP_STATUS_PATH, "utf8");
    return parseBackupStatusFile(raw);
  } catch {
    return {
      lastSuccessfulBackupAt: null,
      version: null,
    };
  }
};

export const readOwnerBackupState = async () => {
  const { lastSuccessfulBackupAt } = await readRuntimeBackupStatus();

  return {
    label: "Backup",
    checkedAt: lastSuccessfulBackupAt,
    status: deriveBackupStatus(lastSuccessfulBackupAt),
  };
};

export type OperatorCompany = {
  id: string;
  name: string;
  email: string;
  market?: "de" | "us" | "unknown";
  createdAt: string;
  deletedAt: string | null;
  userCount: number;
  leadCount: number;
  lastLeadAt: string | null;
  failedNotifications7d: number;
  dueNotifications: number;
  staleProcessingNotifications: number;
  subscriptionPlan: string | null;
  subscriptionStatus: string | null;
  currentPeriodEnd: string | null;
  trialEndsAt?: string | null;
  estimatedMrr?: number;
};

export type OperatorDashboardData = {
  metrics: {
    activeCompanies: number;
    totalUsers: number;
    leadsLast30d: number;
    failedNotifications24h: number;
    dueNotifications: number;
    staleProcessingNotifications: number;
    companiesNeedingAttention: number;
    analytics: {
      eventsLast7d: {
        de: number;
        us: number;
        total: number;
      };
      eventsLast30d: {
        de: number;
        us: number;
        total: number;
      };
      checkoutStartsLast30d: number;
      publicLeadsLast30d: number;
      exportsLast30d: number;
    };
    owner: {
      activeSubscriptions: number;
      trialingSubscriptions: number;
      paymentRiskSubscriptions: number;
      scheduledCancellationSubscriptions: number;
      estimatedMrrEur: number;
      estimatedMrrUsd: number;
      companiesWithNoLeads30d: number;
    };
  };
  companies: OperatorCompany[];
};

export type OperatorCompanyUser = {
  id: string;
  email: string;
  fullName: string | null;
  role: string;
  isOwner: boolean;
  createdAt: string;
  updatedAt: string;
};

export type OperatorCompanyLead = {
  id: string;
  assignedUserId: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  source: string;
  status: string;
  priority: string;
  createdAt: string;
  updatedAt: string;
};

export type OperatorCompanyNotification = {
  id: string;
  leadId: string;
  notificationType: string;
  status: string;
  scheduledFor: string;
  sentAt: string | null;
  errorMessage: string | null;
  attemptCount: number;
  lastAttemptAt: string | null;
  processingStartedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OperatorCompanyDetailData = {
  company: {
    id: string;
    ownerUserId: string;
    name: string;
    contactPerson: string;
    email: string;
    notificationEmail: string | null;
    websiteUrl: string | null;
    phone: string | null;
    industry: string | null;
    timezone: string;
    businessHours: string | null;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
  };
  metrics: {
    userCount: number;
    leadCount: number;
    leadsLast30d: number;
    lastLeadAt: string | null;
    failedNotifications7d: number;
    dueNotifications: number;
    staleProcessingNotifications: number;
    lastSuccessfulNotificationAt: string | null;
  };
  subscription: {
    plan: string;
    status: string;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
  } | null;
  users: OperatorCompanyUser[];
  recentLeads: OperatorCompanyLead[];
  recentNotifications: OperatorCompanyNotification[];
};

export type RecentHumanVisit = {
  occurredAt: string;
  market: "de" | "us" | "unknown";
  source: GrowthSource;
  sourceDetail?: string | null;
};

export type OwnerControlCenterData = {
  mrr: {
    de: number;
    us: number;
  };
  activeCustomers: number;
  runningTrials: number;
  paymentRisks: number;
  scheduledCancellations: number;
  newCompaniesLast7d: number;
  growth: GrowthSummary;
  recentHumanVisits: RecentHumanVisit[];
  analytics: {
    de7d: number;
    us7d: number;
    de30d: number;
    us30d: number;
  };
  serverStatus: "ok" | "degraded";
  healthStatus: "ok" | "degraded";
  queue: {
    due: number;
    failed24h: number;
    stale: number;
  };
  lastErrors: Array<{
    id: string;
    companyId: string;
    message: string;
    updatedAt: string;
  }>;
  lastBackup: {
    label: string;
    checkedAt: string | null;
    status: "Aktuell" | "Überfällig" | "Unbekannt";
  };
  warnings: string[];
};

type CountResult = {
  count: number | null;
  error: Error | null;
};

type RawCompanyOverview = {
  id: string;
  name: string;
  email: string;
  created_at: string;
  deleted_at: string | null;
  user_count: number | string | null;
  lead_count: number | string | null;
  last_lead_at: string | null;
  failed_notifications_7d: number | string | null;
  due_notifications: number | string | null;
  stale_processing_notifications: number | string | null;
  subscription_plan: string | null;
  subscription_status: string | null;
  current_period_end: string | null;
};

type RawSubscriptionSummary = {
  company_id: string;
  status: string | null;
  stripe_subscription_id: string | null;
  stripe_price_id: string | null;
  trial_ends_at: string | null;
  cancel_at_period_end: boolean | null;
};

type RawCompanyMarketEvent = {
  company_id: string | null;
  market: "de" | "us" | "unknown";
  occurred_at: string;
};

type RawCompanyDetail = {
  id: string;
  owner_user_id: string;
  name: string;
  contact_person: string;
  email: string;
  notification_email: string | null;
  website_url: string | null;
  phone: string | null;
  industry: string | null;
  timezone: string;
  business_hours: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type RawUser = {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  created_at: string;
  updated_at: string;
};

type RawLead = {
  id: string;
  assigned_user_id: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  source: string;
  status: string;
  priority: string;
  created_at: string;
  updated_at: string;
};

type RawNotification = {
  id: string;
  lead_id: string;
  notification_type: string;
  status: string;
  scheduled_for: string;
  sent_at: string | null;
  error_message: string | null;
  attempt_count: number | string | null;
  last_attempt_at: string | null;
  processing_started_at: string | null;
  created_at: string;
  updated_at: string;
};

type RawSubscription = {
  plan: string;
  status: string;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
};

type RawRecentQueueError = {
  id: string;
  company_id: string;
  error_message: string | null;
  updated_at: string;
};

const readCount = async (query: PromiseLike<CountResult>) => {
  const { count, error } = await query;

  if (error) {
    throw error;
  }

  return count ?? 0;
};

const toNumber = (value: number | string | null) => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const mapCompanyOverview = (company: RawCompanyOverview): OperatorCompany => ({
  id: company.id,
  name: company.name,
  email: company.email,
  createdAt: company.created_at,
  deletedAt: company.deleted_at,
  userCount: toNumber(company.user_count),
  leadCount: toNumber(company.lead_count),
  lastLeadAt: company.last_lead_at,
  failedNotifications7d: toNumber(company.failed_notifications_7d),
  dueNotifications: toNumber(company.due_notifications),
  staleProcessingNotifications: toNumber(company.stale_processing_notifications),
  subscriptionPlan: company.subscription_plan,
  subscriptionStatus: company.subscription_status,
  currentPeriodEnd: company.current_period_end,
});

const ESTIMATED_MONTHLY_MRR_BY_MARKET = {
  de: 299,
  us: 399,
} as const;

export const calculateCompanyEstimatedMonthlyMrr = ({
  deletedAt,
  market,
  subscriptionStatus,
  subscriptionPlan,
  hasPaidActiveSubscription,
}: {
  deletedAt: string | null;
  market: "de" | "us" | "unknown";
  subscriptionStatus: string | null;
  subscriptionPlan: string | null;
  hasPaidActiveSubscription: boolean;
}) => {
  if (deletedAt !== null || market === "unknown") {
    return 0;
  }

  if (!hasPaidActiveSubscription || subscriptionStatus !== "active") {
    return 0;
  }

  if (!subscriptionPlan || subscriptionPlan.toLowerCase() === "free") {
    return 0;
  }

  return ESTIMATED_MONTHLY_MRR_BY_MARKET[market];
};

const hasPaidStripeActiveSubscription = (subscription: RawSubscriptionSummary | undefined) => {
  if (!subscription) {
    return false;
  }

  const hasStripeSubscriptionId = Boolean(subscription.stripe_subscription_id?.trim());
  const hasStripePriceId = Boolean(subscription.stripe_price_id?.trim());

  return subscription.status === "active" && hasStripeSubscriptionId && hasStripePriceId;
};

const getMarketForCompany = (
  companyId: string,
  marketByCompanyId: Map<string, "de" | "us" | "unknown">,
) => marketByCompanyId.get(companyId) ?? "unknown";

export const getOperatorDashboardData = async (): Promise<OperatorDashboardData> => {
  const supabase = createSupabaseServiceRoleClient();
  const now = new Date();
  const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const staleBefore = new Date(now.getTime() - 10 * 60 * 1000).toISOString();
  const nowIso = now.toISOString();

  const [
    companyOverviewResult,
    activeCompanies,
    totalUsers,
    leadsLast30d,
    failedNotifications24h,
    dueNotifications,
    staleProcessingNotifications,
    analyticsEventsLast7dDe,
    analyticsEventsLast7dUs,
    analyticsEventsLast30dDe,
    analyticsEventsLast30dUs,
    analyticsCheckoutStartsLast30d,
    analyticsPublicLeadsLast30d,
    analyticsExportsLast30d,
    subscriptionsResult,
    marketEventsResult,
  ] = await Promise.all([
    supabase
      .from("operator_company_overview")
      .select("*")
      .neq("id", INTERNAL_OWNER_COMPANY_ID)
      .order("created_at", { ascending: false })
      .limit(100),
    readCount(
      supabase
        .from("companies")
        .select("id", { count: "exact", head: true })
        .neq("id", INTERNAL_OWNER_COMPANY_ID)
        .is("deleted_at", null),
    ),
    readCount(
      supabase
        .from("users")
        .select("id", { count: "exact", head: true })
        .neq("default_company_id", INTERNAL_OWNER_COMPANY_ID),
    ),
    readCount(
      supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .neq("company_id", INTERNAL_OWNER_COMPANY_ID)
        .is("deleted_at", null)
        .gte("created_at", last30Days),
    ),
    readCount(
      supabase
        .from("notification_queue")
        .select("id", { count: "exact", head: true })
        .neq("company_id", INTERNAL_OWNER_COMPANY_ID)
        .eq("status", "failed")
        .gte("updated_at", last24Hours),
    ),
    readCount(
      supabase
        .from("notification_queue")
        .select("id", { count: "exact", head: true })
        .neq("company_id", INTERNAL_OWNER_COMPANY_ID)
        .eq("status", "pending")
        .lte("scheduled_for", nowIso),
    ),
    readCount(
      supabase
        .from("notification_queue")
        .select("id", { count: "exact", head: true })
        .neq("company_id", INTERNAL_OWNER_COMPANY_ID)
        .eq("status", "processing")
        .lte("processing_started_at", staleBefore),
    ),
    readCount(
      supabase
        .from("analytics_events")
        .select("id", { count: "exact", head: true })
        .eq("market", "de")
        .gte("occurred_at", last7Days),
    ),
    readCount(
      supabase
        .from("analytics_events")
        .select("id", { count: "exact", head: true })
        .eq("market", "us")
        .gte("occurred_at", last7Days),
    ),
    readCount(
      supabase
        .from("analytics_events")
        .select("id", { count: "exact", head: true })
        .eq("market", "de")
        .gte("occurred_at", last30Days),
    ),
    readCount(
      supabase
        .from("analytics_events")
        .select("id", { count: "exact", head: true })
        .eq("market", "us")
        .gte("occurred_at", last30Days),
    ),
    readCount(
      supabase
        .from("analytics_events")
        .select("id", { count: "exact", head: true })
        .eq("event_name", "billing_checkout_started")
        .gte("occurred_at", last30Days),
    ),
    readCount(
      supabase
        .from("analytics_events")
        .select("id", { count: "exact", head: true })
        .eq("event_name", "lead_created_public")
        .gte("occurred_at", last30Days),
    ),
    readCount(
      supabase
        .from("analytics_events")
        .select("id", { count: "exact", head: true })
        .eq("event_name", "leads_export_requested")
        .gte("occurred_at", last30Days),
    ),
    supabase
      .from("subscriptions")
      .select("company_id, status, stripe_subscription_id, stripe_price_id, trial_ends_at, cancel_at_period_end")
      .neq("company_id", INTERNAL_OWNER_COMPANY_ID),
    supabase
      .from("analytics_events")
      .select("company_id, market, occurred_at")
      .not("company_id", "is", null)
      .neq("company_id", INTERNAL_OWNER_COMPANY_ID)
      .order("occurred_at", { ascending: false })
      .limit(5000),
  ]);

  if (companyOverviewResult.error) {
    throw companyOverviewResult.error;
  }

  if (subscriptionsResult.error) {
    throw subscriptionsResult.error;
  }

  if (marketEventsResult.error) {
    throw marketEventsResult.error;
  }

  const subscriptions = (subscriptionsResult.data ?? []) as RawSubscriptionSummary[];
  const latestCompanyMarkets = new Map<string, "de" | "us" | "unknown">();

  for (const entry of (marketEventsResult.data ?? []) as RawCompanyMarketEvent[]) {
    if (!entry.company_id || latestCompanyMarkets.has(entry.company_id)) {
      continue;
    }

    latestCompanyMarkets.set(entry.company_id, entry.market);
  }

  const subscriptionsByCompanyId = new Map<string, RawSubscriptionSummary>(
    subscriptions.map((subscription) => [subscription.company_id, subscription]),
  );

  const companies = ((companyOverviewResult.data ?? []) as RawCompanyOverview[])
    .filter((entry) => filterExternalBusinessCompany(entry.id))
    .map((entry) => {
      const overview = mapCompanyOverview(entry);
      const market = getMarketForCompany(overview.id, latestCompanyMarkets);
      const subscription = subscriptionsByCompanyId.get(overview.id);
      const hasPaidActiveSubscription = hasPaidStripeActiveSubscription(subscription);

      const estimatedMrr = calculateCompanyEstimatedMonthlyMrr({
        deletedAt: overview.deletedAt,
        market,
        subscriptionStatus: overview.subscriptionStatus,
        subscriptionPlan: overview.subscriptionPlan,
        hasPaidActiveSubscription,
      });

      return {
        ...overview,
        market,
        trialEndsAt: subscription?.trial_ends_at ?? null,
        estimatedMrr,
      };
    });

  const companiesNeedingAttention = companies.filter(
    (company) =>
      company.deletedAt === null &&
      (company.failedNotifications7d > 0 || company.staleProcessingNotifications > 0),
  ).length;

  const activeSubscriptions = subscriptions.filter(
    (subscription) => filterExternalBusinessCompany(subscription.company_id) && subscription.status === "active",
  ).length;
  const trialingSubscriptions = subscriptions.filter(
    (subscription) => filterExternalBusinessCompany(subscription.company_id) && subscription.status === "trialing",
  ).length;
  const paymentRiskSubscriptions = subscriptions.filter(
    (subscription) =>
      filterExternalBusinessCompany(subscription.company_id) &&
      (subscription.status === "past_due" || subscription.status === "unpaid"),
  ).length;
  const scheduledCancellationSubscriptions = subscriptions.filter(
    (subscription) => filterExternalBusinessCompany(subscription.company_id) && subscription.cancel_at_period_end === true,
  ).length;

  const estimatedMrrEur = companies
    .filter((company) => company.market === "de")
    .reduce((sum, company) => sum + (company.estimatedMrr ?? 0), 0);
  const estimatedMrrUsd = companies
    .filter((company) => company.market === "us")
    .reduce((sum, company) => sum + (company.estimatedMrr ?? 0), 0);
  const companyOverviewById = new Map<string, RawCompanyOverview>(
    ((companyOverviewResult.data ?? []) as RawCompanyOverview[]).map((entry) => [entry.id, entry]),
  );
  const companiesWithNoLeads30d = companies.filter((company) => {
    if (company.deletedAt !== null) {
      return false;
    }

    const rawOverview = companyOverviewById.get(company.id);
    return toNumber(rawOverview?.lead_count ?? 0) > 0 && company.lastLeadAt === null;
  }).length;

  return {
    metrics: {
      activeCompanies,
      totalUsers,
      leadsLast30d,
      failedNotifications24h,
      dueNotifications,
      staleProcessingNotifications,
      companiesNeedingAttention,
      analytics: {
        eventsLast7d: {
          de: analyticsEventsLast7dDe,
          us: analyticsEventsLast7dUs,
          total: analyticsEventsLast7dDe + analyticsEventsLast7dUs,
        },
        eventsLast30d: {
          de: analyticsEventsLast30dDe,
          us: analyticsEventsLast30dUs,
          total: analyticsEventsLast30dDe + analyticsEventsLast30dUs,
        },
        checkoutStartsLast30d: analyticsCheckoutStartsLast30d,
        publicLeadsLast30d: analyticsPublicLeadsLast30d,
        exportsLast30d: analyticsExportsLast30d,
      },
      owner: {
        activeSubscriptions,
        trialingSubscriptions,
        paymentRiskSubscriptions,
        scheduledCancellationSubscriptions,
        estimatedMrrEur,
        estimatedMrrUsd,
        companiesWithNoLeads30d,
      },
    },
    companies,
  };
};

export const getOperatorCompanyDetailData = async (
  companyId: string,
): Promise<OperatorCompanyDetailData | null> => {
  const supabase = createSupabaseServiceRoleClient();
  const now = new Date();
  const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const [companyResult, overviewResult] = await Promise.all([
    supabase
      .from("companies")
      .select(
        "id, owner_user_id, name, contact_person, email, notification_email, website_url, phone, industry, timezone, business_hours, created_at, updated_at, deleted_at",
      )
      .eq("id", companyId)
      .maybeSingle(),
    supabase
      .from("operator_company_overview")
      .select("*")
      .eq("id", companyId)
      .maybeSingle(),
  ]);

  if (companyResult.error) {
    throw companyResult.error;
  }

  if (overviewResult.error) {
    throw overviewResult.error;
  }

  if (!companyResult.data || !overviewResult.data) {
    return null;
  }

  const company = companyResult.data as RawCompanyDetail;
  const overview = mapCompanyOverview(overviewResult.data as RawCompanyOverview);

  const [
    usersResult,
    leadsResult,
    notificationsResult,
    subscriptionResult,
    leadsLast30d,
    lastSuccessfulNotificationResult,
  ] = await Promise.all([
    supabase
      .from("users")
      .select("id, email, full_name, role, created_at, updated_at")
      .or(`id.eq.${company.owner_user_id},default_company_id.eq.${company.id}`)
      .order("created_at", { ascending: true }),
    supabase
      .from("leads")
      .select(
        "id, assigned_user_id, first_name, last_name, email, phone, source, status, priority, created_at, updated_at",
      )
      .eq("company_id", company.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(25),
    supabase
      .from("notification_queue")
      .select(
        "id, lead_id, notification_type, status, scheduled_for, sent_at, error_message, attempt_count, last_attempt_at, processing_started_at, created_at, updated_at",
      )
      .eq("company_id", company.id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("subscriptions")
      .select("plan, status, current_period_start, current_period_end, cancel_at_period_end")
      .eq("company_id", company.id)
      .maybeSingle(),
    readCount(
      supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("company_id", company.id)
        .is("deleted_at", null)
        .gte("created_at", last30Days),
    ),
    supabase
      .from("notification_queue")
      .select("sent_at")
      .eq("company_id", company.id)
      .eq("status", "sent")
      .not("sent_at", "is", null)
      .order("sent_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (usersResult.error) {
    throw usersResult.error;
  }

  if (leadsResult.error) {
    throw leadsResult.error;
  }

  if (notificationsResult.error) {
    throw notificationsResult.error;
  }

  if (subscriptionResult.error) {
    throw subscriptionResult.error;
  }

  if (lastSuccessfulNotificationResult.error) {
    throw lastSuccessfulNotificationResult.error;
  }

  const users = ((usersResult.data ?? []) as RawUser[]).map(
    (user): OperatorCompanyUser => ({
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      isOwner: user.id === company.owner_user_id,
      createdAt: user.created_at,
      updatedAt: user.updated_at,
    }),
  );

  const recentLeads = ((leadsResult.data ?? []) as RawLead[]).map(
    (lead): OperatorCompanyLead => ({
      id: lead.id,
      assignedUserId: lead.assigned_user_id,
      firstName: lead.first_name,
      lastName: lead.last_name,
      email: lead.email,
      phone: lead.phone,
      source: lead.source,
      status: lead.status,
      priority: lead.priority,
      createdAt: lead.created_at,
      updatedAt: lead.updated_at,
    }),
  );

  const recentNotifications = ((notificationsResult.data ?? []) as RawNotification[]).map(
    (notification): OperatorCompanyNotification => ({
      id: notification.id,
      leadId: notification.lead_id,
      notificationType: notification.notification_type,
      status: notification.status,
      scheduledFor: notification.scheduled_for,
      sentAt: notification.sent_at,
      errorMessage: notification.error_message,
      attemptCount: toNumber(notification.attempt_count),
      lastAttemptAt: notification.last_attempt_at,
      processingStartedAt: notification.processing_started_at,
      createdAt: notification.created_at,
      updatedAt: notification.updated_at,
    }),
  );

  const subscription = subscriptionResult.data
    ? (() => {
        const value = subscriptionResult.data as RawSubscription;
        return {
          plan: value.plan,
          status: value.status,
          currentPeriodStart: value.current_period_start,
          currentPeriodEnd: value.current_period_end,
          cancelAtPeriodEnd: value.cancel_at_period_end,
        };
      })()
    : null;

  const lastSuccessfulNotification = lastSuccessfulNotificationResult.data as {
    sent_at: string | null;
  } | null;

  return {
    company: {
      id: company.id,
      ownerUserId: company.owner_user_id,
      name: company.name,
      contactPerson: company.contact_person,
      email: company.email,
      notificationEmail: company.notification_email,
      websiteUrl: company.website_url,
      phone: company.phone,
      industry: company.industry,
      timezone: company.timezone,
      businessHours: company.business_hours,
      createdAt: company.created_at,
      updatedAt: company.updated_at,
      deletedAt: company.deleted_at,
    },
    metrics: {
      userCount: overview.userCount,
      leadCount: overview.leadCount,
      leadsLast30d,
      lastLeadAt: overview.lastLeadAt,
      failedNotifications7d: overview.failedNotifications7d,
      dueNotifications: overview.dueNotifications,
      staleProcessingNotifications: overview.staleProcessingNotifications,
      lastSuccessfulNotificationAt: lastSuccessfulNotification?.sent_at ?? null,
    },
    subscription,
    users,
    recentLeads,
    recentNotifications,
  };
};

export const getRecentHumanVisits = async (limit = 10): Promise<RecentHumanVisit[]> => {
  const supabase = createSupabaseServiceRoleClient();

  const { data, error } = await supabase
    .from("analytics_events")
    .select("event_name, metadata, occurred_at, market")
    .in("event_name", ["visitor", "landing_view"])
    .order("occurred_at", { ascending: false })
    .limit(Math.max(10, limit));

  if (error) {
    throw error;
  }

  const recentVisits = (data ?? []) as Array<{
    event_name?: string | null;
    metadata?: Record<string, unknown> | null;
    occurred_at?: string | null;
    market?: "de" | "us" | "unknown" | null;
  }>;

  return recentVisits
    .filter((entry) => {
      const trafficType = typeof entry.metadata?.traffic_type === "string"
        ? entry.metadata.traffic_type.toLowerCase()
        : "";
      return trafficType === "human" || trafficType === "browser";
    })
    .map((entry) => {
      const market = entry.market === "de" || entry.market === "us" ? entry.market : "unknown";
      const sourceValue = typeof entry.metadata?.source === "string" ? entry.metadata.source : null;
      const sourceDetailValue = typeof entry.metadata?.source_detail === "string"
        ? entry.metadata.source_detail
        : typeof entry.metadata?.referrer_host === "string"
          ? entry.metadata.referrer_host
          : null;

      return {
        occurredAt: entry.occurred_at ?? new Date().toISOString(),
        market,
        source: normalizeGrowthSource(sourceValue),
        sourceDetail: sourceDetailValue,
      } satisfies RecentHumanVisit;
    })
    .slice(0, limit);
};

export const getOwnerGrowthMonthData = async (monthKey?: string) => {
  const supabase = createSupabaseServiceRoleClient();
  const selectedMonthKey = monthKey ?? getMonthKeyInBerlin(new Date());
  const currentRange = getGrowthMonthRange(selectedMonthKey);
  const previousRange = currentRange.previousMonthKey ? getGrowthMonthRange(currentRange.previousMonthKey) : null;

  const baseQuery = supabase
    .from("analytics_events")
    .select("event_name, metadata, occurred_at, company_id, market")
    .in("event_name", [
      "visitor",
      "landing_view",
      "demo_opened",
      "demo_entry",
      "trial_started",
      "trial_cancelled",
      "paid_customer",
      "subscription_cancelled",
    ])
    .gte("occurred_at", GROWTH_ANALYTICS_V1_START_AT)
    .order("occurred_at", { ascending: true });

  const growthEvents = await fetchAllAnalyticsEventsForQuery(baseQuery);
  const events = (growthEvents as Array<{ event_name?: string | null; metadata?: Record<string, unknown> | null; occurred_at?: string | null; company_id?: string | null; market?: "de" | "us" | "unknown" | null }>).filter(
    (event) => !isInternalOwnerCompany(event.company_id ?? null),
  );

  return {
    monthKey: selectedMonthKey,
    monthRange: currentRange,
    previousMonthRange: previousRange,
    summary: buildGrowthSummary(events, { startAt: currentRange.start, endAt: currentRange.end }),
    previousSummary: previousRange
      ? buildGrowthSummary(events, { startAt: previousRange.start, endAt: previousRange.end })
      : null,
  };
};

export const getOwnerControlCenterData = async (): Promise<OwnerControlCenterData> => {
  const supabase = createSupabaseServiceRoleClient();
  const now = new Date();
  const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const [dashboard, newCompaniesLast7d, recentErrorsResult, growthEventsResult, recentHumanVisits] = await Promise.all([
    getOperatorDashboardData(),
    readCount(
      supabase
        .from("companies")
        .select("id", { count: "exact", head: true })
        .neq("id", INTERNAL_OWNER_COMPANY_ID)
        .is("deleted_at", null)
        .gte("created_at", last7Days),
    ),
    supabase
      .from("notification_queue")
      .select("id, company_id, error_message, updated_at")
      .neq("company_id", INTERNAL_OWNER_COMPANY_ID)
      .eq("status", "failed")
      .gte("updated_at", last24Hours)
      .order("updated_at", { ascending: false })
      .limit(5),
    (async () => {
      const growthQuery = supabase
        .from("analytics_events")
        .select("event_name, metadata, occurred_at, company_id")
        .in("event_name", [
          "visitor",
          "landing_view",
          "demo_opened",
          "demo_entry",
          "trial_started",
          "trial_cancelled",
          "paid_customer",
          "subscription_cancelled",
        ])
        .gte("occurred_at", last30Days)
        .order("occurred_at", { ascending: true });
      return fetchAllAnalyticsEventsForQuery(growthQuery);
    })(),
    getRecentHumanVisits(10),
  ]);

  if (recentErrorsResult.error) {
    throw recentErrorsResult.error;
  }

  const queue = {
    due: dashboard.metrics.dueNotifications,
    failed24h: dashboard.metrics.failedNotifications24h,
    stale: dashboard.metrics.staleProcessingNotifications,
  };

  const warnings = [
    queue.stale > 0 ? `${queue.stale} queue item(s) stuck in processing.` : null,
    dashboard.metrics.owner.paymentRiskSubscriptions > 0
      ? `${dashboard.metrics.owner.paymentRiskSubscriptions} subscription(s) at payment risk.`
      : null,
    dashboard.metrics.owner.scheduledCancellationSubscriptions > 0
      ? `${dashboard.metrics.owner.scheduledCancellationSubscriptions} cancellation(s) scheduled.`
      : null,
    dashboard.metrics.companiesNeedingAttention > 0
      ? `${dashboard.metrics.companiesNeedingAttention} company account(s) need attention.`
      : null,
  ].filter((entry): entry is string => Boolean(entry));

  const growth = buildGrowthSummary(
    (((growthEventsResult as Array<{
      event_name?: string | null;
      metadata?: Record<string, unknown> | null;
      occurred_at?: string | null;
      company_id?: string | null;
      market?: "de" | "us" | "unknown" | null;
    }>) ?? []).filter((event) => !isInternalOwnerCompany(event.company_id ?? null))),
    { startAt: GROWTH_ANALYTICS_V1_START_AT },
  );

  return {
    mrr: {
      de: dashboard.metrics.owner.estimatedMrrEur,
      us: dashboard.metrics.owner.estimatedMrrUsd,
    },
    activeCustomers: dashboard.metrics.activeCompanies,
    runningTrials: dashboard.metrics.owner.trialingSubscriptions,
    paymentRisks: dashboard.metrics.owner.paymentRiskSubscriptions,
    scheduledCancellations: dashboard.metrics.owner.scheduledCancellationSubscriptions,
    newCompaniesLast7d,
    growth,
    recentHumanVisits,
    analytics: {
      de7d: dashboard.metrics.analytics.eventsLast7d.de,
      us7d: dashboard.metrics.analytics.eventsLast7d.us,
      de30d: dashboard.metrics.analytics.eventsLast30d.de,
      us30d: dashboard.metrics.analytics.eventsLast30d.us,
    },
    serverStatus: queue.stale > 0 ? "degraded" : "ok",
    healthStatus: queue.stale > 0 ? "degraded" : "ok",
    queue,
    lastErrors: ((recentErrorsResult.data ?? []) as RawRecentQueueError[])
      .filter((entry) => filterExternalBusinessCompany(entry.company_id))
      .map((entry) => ({
        id: entry.id,
        companyId: entry.company_id,
        message: entry.error_message?.trim() || "Unknown delivery error",
        updatedAt: entry.updated_at,
      })),
    lastBackup: await readOwnerBackupState(),
    warnings,
  };
};
