import { unstable_cache } from "next/cache";
import { cache } from "react";

import { isVisibleOwnerBusinessNotification } from "@/features/operator/internal-company";
import { createSupabaseServiceRoleClient } from "@/shared/lib/supabase/server";

export const APP_NOTIFICATION_TYPES = [
  "new_inquiry",
  "team_invited",
  "invite_accepted",
  "trial_ends_29_days",
  "trial_ends_27_days",
  "trial_ends_23_days",
  "trial_ends_15_days",
  "trial_ends_7_days",
  "trial_ends_tomorrow",
  "trial_ended",
  "payment_failed",
  "subscription_canceled",
  "subscription_reactivated",
] as const;

const TRIAL_REMINDER_TYPE_BY_REMAINING_DAYS = [
  { remainingDays: 15, type: "trial_ends_15_days" as const },
  { remainingDays: 7, type: "trial_ends_23_days" as const },
  { remainingDays: 3, type: "trial_ends_27_days" as const },
  { remainingDays: 1, type: "trial_ends_29_days" as const },
] as const;

const TRIAL_REMINDER_COPY = {
  de: {
    "trial_ends_15_days": { title: "Testphase läuft noch 15 Tage", message: "Ihre kostenlose Testphase läuft noch 15 Tage. Ohne freiwilligen Abo-Abschluss entstehen keine Kosten. Danach werden operative Funktionen gesperrt." },
    "trial_ends_23_days": { title: "Testphase läuft noch 7 Tage", message: "Ihre kostenlose Testphase läuft noch 7 Tage. Ohne freiwilligen Abo-Abschluss entstehen keine Kosten. Danach werden operative Funktionen gesperrt." },
    "trial_ends_27_days": { title: "Testphase läuft noch 3 Tage", message: "Ihre kostenlose Testphase läuft noch 3 Tage. Ohne freiwilligen Abo-Abschluss entstehen keine Kosten. Danach werden operative Funktionen gesperrt." },
    "trial_ends_29_days": { title: "Testphase endet morgen", message: "Ihre kostenlose Testphase endet morgen. Ohne freiwilligen Abo-Abschluss entstehen keine Kosten. Danach werden operative Funktionen gesperrt." },
  },
  us: {
    "trial_ends_15_days": { title: "Your trial has 15 days left", message: "Your free trial has 15 days left. No charges are incurred without a voluntary paid upgrade. Your operational features will be locked after expiry." },
    "trial_ends_23_days": { title: "Your trial has 7 days left", message: "Your free trial has 7 days left. No charges are incurred without a voluntary paid upgrade. Your operational features will be locked after expiry." },
    "trial_ends_27_days": { title: "Your trial has 3 days left", message: "Your free trial has 3 days left. No charges are incurred without a voluntary paid upgrade. Your operational features will be locked after expiry." },
    "trial_ends_29_days": { title: "Your trial ends tomorrow", message: "Your free trial ends tomorrow. No charges are incurred without a voluntary paid upgrade. Your operational features will be locked after expiry." },
  },
} as const;

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export type AppNotificationType = (typeof APP_NOTIFICATION_TYPES)[number];

export const getTrialReminderTypeForRemainingDays = (remainingDays: number | null | undefined) => {
  if (remainingDays === null || remainingDays === undefined || !Number.isFinite(remainingDays)) {
    return null;
  }

  const normalized = Math.round(remainingDays);
  return TRIAL_REMINDER_TYPE_BY_REMAINING_DAYS.find((entry) => entry.remainingDays === normalized)?.type ?? null;
};

export const getDueTrialReminderType = (trialEndsAt: string | null | undefined, now = new Date()) => {
  if (!trialEndsAt) {
    return null;
  }

  const endsAtMs = Date.parse(trialEndsAt);
  if (!Number.isFinite(endsAtMs)) {
    return null;
  }

  const remainingMs = endsAtMs - now.getTime();
  if (remainingMs <= 0) {
    return null;
  }

  const remainingDays = Math.ceil(remainingMs / MILLISECONDS_PER_DAY);
  return getTrialReminderTypeForRemainingDays(remainingDays);
};

export const ensureDueTrialReminderNotification = async ({
  companyId,
  status,
  trialEndsAt,
  market,
  now = new Date(),
}: {
  companyId: string;
  status?: string | null;
  trialEndsAt: string | null | undefined;
  market?: "de" | "us" | "unknown" | null;
  now?: Date;
}) => {
  if (status && status !== "trialing") {
    return null;
  }

  const reminderType = getDueTrialReminderType(trialEndsAt, now);
  if (!reminderType) {
    return null;
  }

  const resolvedMarket = market === "us" ? "us" : "de";
  const copy = TRIAL_REMINDER_COPY[resolvedMarket][reminderType];
  if (!copy) {
    return null;
  }

  await createAppNotification({
    companyId,
    type: reminderType,
    title: copy.title,
    message: copy.message,
    dedupeKey: `trial-reminder:${companyId}:${reminderType}`,
    metadata: {
      source: "local_trial_reminder",
      trialEndsAt: trialEndsAt ?? null,
      reminderType,
      triggeredAt: now.toISOString(),
    },
  });

  return reminderType;
};

export type AppNotification = {
  id: string;
  company_id: string;
  actor_user_id: string | null;
  type: AppNotificationType;
  title: string;
  message: string;
  metadata: Record<string, unknown>;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
};

type CreateAppNotificationInput = {
  companyId: string;
  actorUserId?: string | null;
  type: AppNotificationType;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
  dedupeKey?: string;
};

const toNotificationType = (value: string): AppNotificationType => {
  if ((APP_NOTIFICATION_TYPES as readonly string[]).includes(value)) {
    return value as AppNotificationType;
  }

  return "new_inquiry";
};

export const createAppNotification = async (input: CreateAppNotificationInput) => {
  const supabase = createSupabaseServiceRoleClient();

  const { error } = await supabase
    .from("app_notifications")
    .insert({
      actor_user_id: input.actorUserId ?? null,
      company_id: input.companyId,
      dedupe_key: input.dedupeKey ?? null,
      message: input.message,
      metadata: input.metadata ?? {},
      title: input.title,
      type: input.type,
    });

  if (error) {
    const details = String(error.message ?? "").toLowerCase();
    if (details.includes("duplicate key")) {
      return;
    }
    throw error;
  }
};

export const listCompanyNotifications = async (companyId: string, limit = 50) => {
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase
    .from("app_notifications")
    .select("id, company_id, actor_user_id, type, title, message, metadata, is_read, read_at, created_at")
    .eq("company_id", companyId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw error;
  }

  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    company_id: String(row.company_id),
    actor_user_id: row.actor_user_id ? String(row.actor_user_id) : null,
    type: toNotificationType(String(row.type)),
    title: String(row.title),
    message: String(row.message),
    metadata: (row.metadata as Record<string, unknown>) ?? {},
    is_read: Boolean(row.is_read),
    read_at: row.read_at ? String(row.read_at) : null,
    created_at: String(row.created_at),
  })) as AppNotification[];
};

export const listOwnerBusinessNotifications = async (limit = 20) => {
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase
    .from("app_notifications")
    .select("id, company_id, actor_user_id, type, title, message, metadata, is_read, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(limit * 6);

  if (error) {
    throw error;
  }

  return ((data ?? []) as Array<Record<string, unknown>>)
    .map((row) => ({
      id: String(row.id),
      company_id: row.company_id ? String(row.company_id) : "",
      actor_user_id: row.actor_user_id ? String(row.actor_user_id) : null,
      type: toNotificationType(String(row.type)),
      title: String(row.title),
      message: String(row.message),
      metadata: (row.metadata as Record<string, unknown>) ?? {},
      is_read: Boolean(row.is_read),
      read_at: row.read_at ? String(row.read_at) : null,
      created_at: String(row.created_at),
    }))
    .filter((entry) => isVisibleOwnerBusinessNotification({
      company_id: entry.company_id || null,
      created_at: entry.created_at,
    }))
    .slice(0, limit) as AppNotification[];
};

export const getOwnerBusinessNotificationCount = async () => {
  const notifications = await listOwnerBusinessNotifications(200);
  return notifications.length;
};

const loadCompanyUnreadNotificationCount = async (companyId: string) => {
  const supabase = createSupabaseServiceRoleClient();
  const { count, error } = await supabase
    .from("app_notifications")
    .select("id", { count: "exact", head: true })
    .eq("company_id", companyId)
    .eq("is_read", false);

  if (error) {
    throw error;
  }

  return count ?? 0;
};

const getSharedCompanyUnreadNotificationCount = unstable_cache(
  loadCompanyUnreadNotificationCount,
  ["company-unread-notification-count"],
  { revalidate: 3 },
);

const unreadCountInFlight = new Map<string, Promise<number>>();

const loadCoalescedUnreadCount = (companyId: string) => {
  const existing = unreadCountInFlight.get(companyId);

  if (existing) {
    return existing;
  }

  const pending = getSharedCompanyUnreadNotificationCount(companyId).finally(() => {
    if (unreadCountInFlight.get(companyId) === pending) {
      unreadCountInFlight.delete(companyId);
    }
  });

  unreadCountInFlight.set(companyId, pending);
  return pending;
};

export const getCompanyUnreadNotificationCount = cache(loadCoalescedUnreadCount);

export const markNotificationRead = async (companyId: string, notificationId: string) => {
  const supabase = createSupabaseServiceRoleClient();
  const { error } = await supabase
    .from("app_notifications")
    .update({
      is_read: true,
      read_at: new Date().toISOString(),
    })
    .eq("company_id", companyId)
    .eq("id", notificationId);

  if (error) {
    throw error;
  }
};

export const markAllNotificationsRead = async (companyId: string) => {
  const supabase = createSupabaseServiceRoleClient();
  const { error } = await supabase
    .from("app_notifications")
    .update({
      is_read: true,
      read_at: new Date().toISOString(),
    })
    .eq("company_id", companyId)
    .eq("is_read", false);

  if (error) {
    throw error;
  }
};