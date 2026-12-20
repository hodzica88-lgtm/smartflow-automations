import * as SecureStore from "expo-secure-store";
import { createClient, type Session } from "@supabase/supabase-js";

import {
  assertCompanyAccess,
  CompanyAccessError,
  normalizeLeadStatus,
  normalizeNotificationType,
  type LeadStatus,
} from "@/lib/tenant";

const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? "https://example.supabase.co";
const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "demo-anon-key";

const secureStorage = {
  async getItem(key: string) {
    const isAvailable = await SecureStore.isAvailableAsync();

    if (!isAvailable) {
      return null;
    }

    return SecureStore.getItemAsync(key);
  },
  async setItem(key: string, value: string) {
    const isAvailable = await SecureStore.isAvailableAsync();

    if (!isAvailable) {
      return;
    }

    await SecureStore.setItemAsync(key, value);
  },
  async removeItem(key: string) {
    const isAvailable = await SecureStore.isAvailableAsync();

    if (!isAvailable) {
      return;
    }

    await SecureStore.deleteItemAsync(key);
  },
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storage: secureStorage,
  },
});

export const getCurrentSession = async (): Promise<Session | null> => {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  return data.session ?? null;
};

export const signInWithEmail = async (email: string, password: string) =>
  supabase.auth.signInWithPassword({ email, password });

export const sendPasswordResetLink = async (email: string) =>
  supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: "varnito://reset-password",
  });

export const exchangeResetCodeForSession = async (code: string) =>
  supabase.auth.exchangeCodeForSession(code);

export const updatePassword = async (password: string) =>
  supabase.auth.updateUser({ password });

export const signOut = async () => supabase.auth.signOut();

export type CompanyAccessState =
  | "platform-owner"
  | "active-access"
  | "blocked-access"
  | "technical-error";

export type UserCompanyContext = {
  companyId: string | null;
  role: string | null;
  teamStatus: string | null;
  isOwner: boolean;
  isPrimaryOwner: boolean;
  hasAppAccess: boolean;
  accessState: CompanyAccessState;
  billingStatus: string | null;
};

const hasActiveBillingAccess = (
  status: string | null | undefined,
  trialEndsAt: string | null | undefined,
  currentPeriodEnd: string | null | undefined,
  cancelAt: string | null | undefined,
  cancelAtPeriodEnd: boolean | null | undefined,
  now = new Date(),
) => {
  const toFuture = (value: string | null | undefined) => {
    if (!value) {
      return false;
    }

    const timestamp = Date.parse(value);
    return Number.isFinite(timestamp) && timestamp > now.getTime();
  };

  if (status === "active") {
    return true;
  }

  if (status === "trialing") {
    return toFuture(trialEndsAt ?? currentPeriodEnd);
  }

  if (status === "canceled") {
    if (toFuture(cancelAt)) {
      return true;
    }

    if (cancelAtPeriodEnd && toFuture(currentPeriodEnd)) {
      return true;
    }
  }

  return false;
};

const buildCompanyContext = ({
  companyId,
  role,
  teamStatus,
  isOwner,
  isPrimaryOwner,
  billingStatus,
  hasAppAccess,
  accessState,
}: {
  companyId: string | null;
  role: string | null;
  teamStatus: string | null;
  isOwner: boolean;
  isPrimaryOwner: boolean;
  billingStatus: string | null;
  hasAppAccess: boolean;
  accessState?: CompanyAccessState | null;
}): UserCompanyContext => ({
  companyId,
  role,
  teamStatus,
  isOwner,
  isPrimaryOwner,
  hasAppAccess,
  accessState: accessState ?? "blocked-access",
  billingStatus,
});

const appApiBaseUrl = (process.env.EXPO_PUBLIC_APP_URL ?? "").replace(/\/+$/, "");

const getAuthHeaders = async () => {
  const session = await getCurrentSession();
  const accessToken = session?.access_token;

  if (!accessToken) {
    return null;
  }

  return {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
  };
};

const fetchJsonFromAppApi = async <T>(path: string): Promise<T> => {
  const headers = await getAuthHeaders();

  if (!headers) {
    throw new CompanyAccessError("technical", "Bitte melde dich erneut an.");
  }

  if (!appApiBaseUrl) {
    throw new CompanyAccessError("technical", "Die App-URL ist für den mobilen Datenzugriff nicht konfiguriert.");
  }

  const response = await fetch(`${appApiBaseUrl}${path}`, {
    method: "GET",
    headers,
  });

  const payload = (await response.json().catch(() => null)) as { ok?: boolean; message?: string; data?: unknown } | null;

  if (!response.ok) {
    const message = payload?.message ?? "Die Kundendaten konnten derzeit nicht geladen werden.";

    if (response.status === 401) {
      throw new CompanyAccessError("technical", message);
    }

    if (response.status === 402 || response.status === 403) {
      throw new CompanyAccessError("missing-permission", message);
    }

    throw new CompanyAccessError("technical", message);
  }

  return (payload?.data as T) ?? ((payload ?? {}) as T);
};

export const fetchCurrentCompanyContext = async (): Promise<UserCompanyContext | null> => {
  const session = await getCurrentSession();

  if (!session?.user?.id) {
    return null;
  }

  const response = await fetchJsonFromAppApi<{
    companyId: string | null;
    role: string | null;
    teamStatus: string | null;
    isOwner: boolean;
    isPrimaryOwner: boolean;
    hasAppAccess: boolean;
    accessState: CompanyAccessState;
    billingStatus: string | null;
  }>("/api/mobile/company-context");

  return buildCompanyContext({
    companyId: response.companyId,
    role: response.role,
    teamStatus: response.teamStatus,
    isOwner: response.isOwner,
    isPrimaryOwner: response.isPrimaryOwner,
    billingStatus: response.billingStatus,
    hasAppAccess: response.hasAppAccess,
    accessState: response.accessState,
  });
};

export const getCompanyAccessErrorMessage = (error: unknown, language: "de" | "en" = "de") => {
  const isGerman = language === "de";

  if (error instanceof CompanyAccessError) {
    if (error.code === "missing-company") {
      return isGerman
        ? "Du bist noch keinem Kundenunternehmen zugeordnet. Bitte kontaktiere den Varnito-Administrator."
        : "You are not assigned to a customer company yet. Please contact the Varnito administrator.";
    }

    if (error.code === "missing-permission") {
      return isGerman
        ? "Du hast keine Berechtigung für diese Kundendaten."
        : "You do not have permission to access this customer data.";
    }

    return isGerman
      ? "Die Kundendaten konnten derzeit nicht geladen werden. Bitte versuche es später erneut."
      : "The customer data could not be loaded at the moment. Please try again later.";
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return isGerman
    ? "Die Kundendaten konnten derzeit nicht geladen werden. Bitte versuche es später erneut."
    : "The customer data could not be loaded at the moment. Please try again later.";
};

type LeadRow = {
  id: string;
  company_id: string;
  status: string | null;
  first_name: string | null;
  last_name: string | null;
  company_name: string | null;
  created_at: string | null;
};

export const fetchDashboardLeads = async () => {
  const companyContext = await fetchCurrentCompanyContext();

  if (!companyContext) {
    return [];
  }

  const rows = await fetchJsonFromAppApi<Array<{
    id: string;
    company_id: string;
    status: string | null;
    first_name: string | null;
    last_name: string | null;
    company_name: string | null;
    created_at: string | null;
  }>>("/api/mobile/dashboard");

  return rows.map((lead) => {
    const name = [lead.first_name, lead.last_name].filter(Boolean).join(" ") || lead.company_name || "Unbekannt";
    const status = normalizeLeadStatus(lead.status) as LeadStatus;

    return {
      id: lead.id,
      name,
      status,
      companyId: lead.company_id,
      createdAt: lead.created_at ?? new Date().toISOString(),
      isExternal: !lead.first_name && !lead.last_name,
    };
  });
};

export const fetchAppNotifications = async () => {
  const companyContext = await fetchCurrentCompanyContext();

  if (!companyContext) {
    return [];
  }

  const rows = await fetchJsonFromAppApi<Array<{
    id: string;
    company_id: string;
    title: string;
    message: string;
    type: string;
    created_at: string | null;
    is_read: boolean | null;
  }>>("/api/mobile/notifications");

  return rows.map((notification) => ({
    id: notification.id,
    companyId: notification.company_id,
    title: notification.title,
    message: notification.message,
    type: normalizeNotificationType(notification.type),
    createdAt: notification.created_at ?? new Date().toISOString(),
    isRead: Boolean(notification.is_read),
  }));
};

type TeamUserRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  role: string | null;
  team_status: string | null;
  default_company_id: string | null;
};

export const fetchTeamUsers = async () => {
  const companyContext = await fetchCurrentCompanyContext();

  if (!companyContext) {
    return [];
  }

  if (companyContext.accessState === "blocked-access") {
    throw new CompanyAccessError("missing-permission", "Du hast keine Berechtigung für die Teamdaten dieses Kunden.");
  }

  const rows = await fetchJsonFromAppApi<TeamUserRow[]>("/api/mobile/team");

  const safeRows = rows.filter((row) => assertCompanyAccess(row.default_company_id, companyContext.companyId));

  if (safeRows.length !== rows.length) {
    throw new CompanyAccessError("missing-permission", "Du hast keine Berechtigung für die Teamdaten dieses Kunden.");
  }

  return safeRows.map((row) => ({
    id: row.id,
    name: row.full_name || row.email || "Unbekannter Nutzer",
    role: row.role || "member",
    status: row.team_status === "active" ? "Aktiv" : "Ausstehend",
  }));
};

export type OwnerPeriod = "today" | "7d" | "30d" | "month" | "all";

export type OwnerDashboardData = {
  period: OwnerPeriod;
  overview: {
    registeredCompanies: number;
    activeTrials: number;
    expiredTrials: number;
    payingCustomers: number | null;
    activeSubscriptions: number | null;
    canceledSubscriptions: number;
    mrrMinor: { eur: number; usd: number } | null;
    grossPaymentsMinor: { eur: number; usd: number } | null;
    netRevenueMinor: { eur: number; usd: number } | null;
    newRegistrations: number;
    trialToPayingCohortSize: number;
    trialToPayingConversion: number | null;
  };
  customers: Array<{
    id: string;
    name: string;
    website: string | null;
    contactEmail: string;
    market: "de" | "us" | "unknown";
    registeredAt: string;
    accountStatus: string;
    trialStartedAt: string | null;
    trialEndsAt: string | null;
    remainingTrialDays: number | null;
    subscriptionStatus: string;
    paymentStatus: string;
    lastActivityAt: string;
    isCanceled: boolean;
  }>;
  analytics: {
    available: boolean;
    period: OwnerPeriod;
    visitorCount: number | null;
    pageViews: number | null;
    demoCalls: number | null;
    registrationsStarted: number | null;
    registrationsCompleted: number | null;
    trialsStarted: number | null;
    checkoutCalls: number | null;
    successfulSubscriptions: number | null;
    visitorSources: null;
  };
  dataSources: {
    supabase: "available";
    stripe: "available" | "unavailable";
    posthog: "unavailable";
    heycatch: "unavailable";
  };
};

export const fetchOwnerDashboard = async (period: OwnerPeriod): Promise<OwnerDashboardData> =>
  fetchJsonFromAppApi<OwnerDashboardData>(`/api/mobile/owner/dashboard?period=${period}`);
