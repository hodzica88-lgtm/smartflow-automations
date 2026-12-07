import * as SecureStore from "expo-secure-store";
import { createClient, type Session } from "@supabase/supabase-js";

import {
  assertCompanyAccess,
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

export const signOut = async () => supabase.auth.signOut();

export type UserCompanyContext = {
  companyId: string;
  role: string | null;
  teamStatus: string | null;
  isOwner: boolean;
};

export const fetchCurrentCompanyContext = async (): Promise<UserCompanyContext | null> => {
  const session = await getCurrentSession();

  if (!session?.user?.id) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("default_company_id, role, team_status")
    .eq("id", session.user.id)
    .maybeSingle();

  if (profileError) {
    throw profileError;
  }

  const companyId = typeof profile?.default_company_id === "string" ? profile.default_company_id : null;

  if (!companyId) {
    return null;
  }

  const { data: company, error: companyError } = await supabase
    .from("companies")
    .select("id, owner_user_id")
    .eq("id", companyId)
    .maybeSingle();

  if (companyError) {
    throw companyError;
  }

  if (!company) {
    return null;
  }

  return {
    companyId,
    role: profile?.role ?? null,
    teamStatus: profile?.team_status ?? null,
    isOwner: company.owner_user_id === session.user.id,
  };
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

  const { data, error } = await supabase
    .from("leads")
    .select("id, company_id, status, first_name, last_name, company_name, created_at")
    .eq("company_id", companyContext.companyId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    throw error;
  }

  return ((data ?? []) as LeadRow[]).map((lead) => {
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

  const { data, error } = await supabase
    .from("app_notifications")
    .select("id, company_id, title, message, type, created_at, is_read")
    .eq("company_id", companyContext.companyId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    throw error;
  }

  return ((data ?? []) as Array<{ id: string; company_id: string; title: string; message: string; type: string; created_at: string | null; is_read: boolean | null }>).map((notification) => ({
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

  const { data, error } = await supabase
    .from("users")
    .select("id, full_name, email, role, team_status, default_company_id")
    .eq("default_company_id", companyContext.companyId)
    .in("role", ["owner", "admin", "member"])
    .order("created_at", { ascending: true });

  if (error) {
    throw error;
  }

  const rows = (data ?? []) as TeamUserRow[];
  const safeRows = rows.filter((row) => assertCompanyAccess(row.default_company_id, companyContext.companyId));

  return safeRows.map((row) => ({
    id: row.id,
    name: row.full_name || row.email || "Unbekannter Nutzer",
    role: row.role || "member",
    status: row.team_status === "active" ? "Aktiv" : "Ausstehend",
  }));
};
