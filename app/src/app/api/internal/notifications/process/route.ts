import { createSupabaseServiceRoleClient } from "@/shared/lib/supabase/server";
import { loadServerEnv } from "@/shared/config/env";
import { getCompanyBranding } from "@/features/branding/service";
import { composeTransactionalEmail } from "@/features/email/service";
import { ensureDueTrialReminderNotification } from "@/features/notifications/service";
import { sendLeadPushNotificationsForCompany, sendMobilePushNotificationsForCompany } from "@/features/push/server";
import { resolveMarketFromHost } from "@/shared/i18n/market";

const INTERNAL_API_SECRET_HEADER = "x-internal-api-secret";
const MAX_QUEUE_BATCH = 25;
const BREVO_SMTP_EMAIL_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
const BLOCKED_OWNER_NOTIFICATION_RECIPIENT = "blocked-owner@internal.local";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_TOTAL_ATTEMPTS = 5;
const RETRY_DELAY_MINUTES_BY_ATTEMPT: Record<number, number> = {
  1: 1,
  2: 3,
  3: 10,
  4: 15,
};
const TEMPORARY_HTTP_STATUSES = new Set([408, 425, 429]);

type NotificationQueueItem = {
  id: string;
  company_id: string;
  lead_id: string | null;
  notification_type: string;
  status: string;
  scheduled_for: string;
  attempt_count: number;
  last_attempt_at: string | null;
  processing_started_at: string | null;
};

type CompanyData = {
  id: string;
  name: string;
  owner_user_id: string;
  email: string;
  notification_email: string | null;
  contact_person: string | null;
};

type UserData = {
  id: string;
  email: string | null;
  full_name: string | null;
};

type LeadData = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  inquiry_type: string | null;
  notes: string | null;
  created_at: string;
};

type BrevoEmailAddress = {
  email: string;
  name?: string;
};

type BrevoEmailPayload = {
  sender: BrevoEmailAddress;
  to: BrevoEmailAddress[];
  subject: string;
  htmlContent: string;
  replyTo?: BrevoEmailAddress;
};

type ProcessedNotificationSummary = {
  id: string;
  notification_type: string;
  status: "sent" | "failed";
  error_message?: string | null;
};

type BrevoErrorDetails = {
  message: string | null;
  code: string | null;
};

export const runtime = "nodejs";

const jsonResponse = (body: object, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const normalizeEmail = (value: string | null | undefined) => {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const isValidEmail = (value: string | null | undefined) => {
  if (!value) {
    return false;
  }

  return value.length <= 320 && EMAIL_REGEX.test(value);
};

const isBlockedOwnerRecipientEmail = (value: string | null | undefined) => {
  if (!value) {
    return false;
  }

  const normalized = value.trim().toLowerCase();
  if (!isValidEmail(normalized)) {
    return false;
  }

  const [, domain] = normalized.split("@");
  if (!domain) {
    return false;
  }

  return normalized === BLOCKED_OWNER_NOTIFICATION_RECIPIENT || domain.endsWith(".local");
};

const getLeadFullName = (lead: LeadData) => {
  const first = lead.first_name?.trim() ?? "";
  const last = lead.last_name?.trim() ?? "";
  const fullName = `${first} ${last}`.trim();

  return fullName.length > 0 ? fullName : null;
};

const getMissingBrevoEnv = (serverEnv: ReturnType<typeof loadServerEnv>) => {
  const missing: string[] = [];

  if (!serverEnv.brevoApiKey) {
    missing.push("BREVO_API_KEY");
  }
  if (!serverEnv.brevoSenderEmail) {
    missing.push("BREVO_SENDER_EMAIL");
  }
  if (!serverEnv.brevoSenderName) {
    missing.push("BREVO_SENDER_NAME");
  }

  return missing;
};

const extractBrevoErrorDetails = async (response: Response): Promise<BrevoErrorDetails> => {
  try {
    const raw = await response.text();
    if (!raw) {
      return { message: null, code: null };
    }

    try {
      const parsed = JSON.parse(raw) as { message?: unknown; code?: unknown };
      const message =
        typeof parsed.message === "string" && parsed.message.trim().length > 0
          ? parsed.message.trim()
          : null;
      const code =
        typeof parsed.code === "string" && parsed.code.trim().length > 0
          ? parsed.code.trim()
          : null;

      return { message, code };
    } catch {
      const fallback = raw.slice(0, 240).trim();
      return { message: fallback.length > 0 ? fallback : null, code: null };
    }
  } catch {
    return { message: null, code: null };
  }
};

const formatBrevoErrorMessage = (status: number, details: BrevoErrorDetails) => {
  if (details.message && details.code) {
    return `Brevo API error (${status}): ${details.message} (${details.code}).`;
  }

  if (details.message) {
    return `Brevo API error (${status}): ${details.message}.`;
  }

  if (details.code) {
    return `Brevo API error (${status}): ${details.code}.`;
  }

  return `Brevo API error (${status}).`;
};

const getRetryDelayMinutes = (attemptCount: number) =>
  RETRY_DELAY_MINUTES_BY_ATTEMPT[attemptCount] ?? null;

const getRetryScheduledFor = (attemptCount: number) => {
  const delayMinutes = getRetryDelayMinutes(attemptCount);
  if (!delayMinutes) {
    return null;
  }

  return new Date(Date.now() + delayMinutes * 60 * 1000).toISOString();
};

const isTemporaryBrevoHttpFailure = (status: number) =>
  TEMPORARY_HTTP_STATUSES.has(status) || status >= 500;

export async function POST(request: Request) {
  const serverEnv = loadServerEnv();
  const forwarded = request.headers.get("forwarded");
  const forwardedHostMatch = forwarded?.match(/(?:^|[;,\s])host=([^;\s,]+)/i);
  const requestHostHeader =
    request.headers.get("x-forwarded-host") ??
    forwardedHostMatch?.[1] ??
    request.headers.get("x-original-host") ??
    request.headers.get("host");
  const market = resolveMarketFromHost(requestHostHeader);
  const internalApiSecret = serverEnv.internalApiSecret;

  if (!internalApiSecret) {
    return jsonResponse(
      {
        ok: false,
        processed: 0,
        failed: 0,
        skippedFuture: 0,
        processedIds: [],
        results: [],
        message: "Internal API secret is not configured.",
      },
      500,
    );
  }

  const providedSecret = request.headers.get(INTERNAL_API_SECRET_HEADER);

  if (!providedSecret || providedSecret !== internalApiSecret) {
    return jsonResponse(
      {
        ok: false,
        processed: 0,
        failed: 0,
        skippedFuture: 0,
        processedIds: [],
        results: [],
        message: "Unauthorized.",
      },
      401,
    );
  }

  const supabase = createSupabaseServiceRoleClient();
  const now = new Date().toISOString();

  const { data: queueItems, error: queueError } = await supabase.rpc(
    "claim_notification_queue_items",
    { p_batch_size: MAX_QUEUE_BATCH },
  );

  if (queueError) {
    return jsonResponse(
      {
        ok: false,
        processed: 0,
        failed: 0,
        skippedFuture: 0,
        processedIds: [],
        results: [],
        message: `Failed to load notification queue: ${queueError.message}`,
      },
      500,
    );
  }

  const items = (queueItems ?? []) as NotificationQueueItem[];

  const reminderCompanies = new Map<string, { market?: "de" | "us" | "unknown" | null; status?: string | null; trialEndsAt?: string | null }>();

  for (const item of items) {
    if (item.notification_type !== "owner_new_lead") {
      continue;
    }

    const existing = reminderCompanies.get(item.company_id);
    if (existing) {
      continue;
    }

    const { data: companyRow, error: companyRowError } = await supabase
      .from("companies")
      .select("market, trial_ends_at, status")
      .eq("id", item.company_id)
      .maybeSingle();

    if (companyRowError) {
      console.warn("Trial reminder company lookup failed", { companyId: item.company_id, error: companyRowError.message });
      continue;
    }

    if (!companyRow) {
      continue;
    }

    reminderCompanies.set(item.company_id, {
      market: companyRow.market ?? "unknown",
      status: companyRow.status ?? null,
      trialEndsAt: companyRow.trial_ends_at ?? null,
    });
  }

  for (const [companyId, reminderData] of reminderCompanies.entries()) {
    if (!reminderData.trialEndsAt) {
      continue;
    }

    try {
      await ensureDueTrialReminderNotification({
        companyId,
        status: reminderData.status ?? null,
        trialEndsAt: reminderData.trialEndsAt,
        market: reminderData.market,
      });
    } catch (error) {
      console.warn("Trial reminder dispatch failed", {
        companyId,
        market: reminderData.market,
        trialEndsAt: reminderData.trialEndsAt,
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  const { count: futureCount, error: futureCountError } = await supabase
    .from("notification_queue")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending")
    .gt("scheduled_for", now);

  const skippedFuture = futureCountError ? 0 : futureCount ?? 0;

  if (items.length === 0) {
    return jsonResponse(
      {
        ok: true,
        processed: 0,
        failed: 0,
        skippedFuture,
        processedIds: [],
        results: [],
        message: "No due notifications to process.",
      },
      200,
    );
  }

  const missingBrevoEnv = getMissingBrevoEnv(serverEnv);
  const results: ProcessedNotificationSummary[] = [];
  const processedIds: string[] = [];
  let processedCount = 0;
  let failedCount = 0;

  for (const item of items) {
    try {
      let errorMessage: string | null = null;
      const attemptCount = item.attempt_count;
      const canRetry = attemptCount < MAX_TOTAL_ATTEMPTS;

      if (missingBrevoEnv.length > 0) {
        throw new Error(
          `Missing Brevo configuration: ${missingBrevoEnv.join(", ")}. Notifications cannot be sent.`,
        );
      }

      if (!isValidEmail(serverEnv.brevoSenderEmail)) {
        throw new Error("BREVO_SENDER_EMAIL is missing or invalid.");
      }

      const { data: company, error: companyError } = await supabase
        .from("companies")
        .select("id, name, owner_user_id, email, notification_email, contact_person")
        .eq("id", item.company_id)
        .single();

      if (companyError || !company) {
        throw new Error(
          `Failed to fetch company data: ${companyError?.message || "Company not found"}`,
        );
      }

      const { data: owner, error: ownerError } = await supabase
        .from("users")
        .select("id, email, full_name")
        .eq("id", (company as CompanyData).owner_user_id)
        .single();

      if (ownerError || !owner) {
        throw new Error(
          `Failed to fetch owner email: ${ownerError?.message || "Owner not found"}`,
        );
      }

      let leadData: LeadData | null = null;

      if (
        item.notification_type === "customer_confirmation" ||
        item.notification_type === "owner_new_lead"
      ) {
        if (!item.lead_id) {
          throw new Error(`Missing lead_id for ${item.notification_type}.`);
        }

        const { data: lead, error: leadError } = await supabase
          .from("leads")
          .select(
            "id, first_name, last_name, email, phone, inquiry_type, notes, created_at",
          )
          .eq("id", item.lead_id)
          .eq("company_id", item.company_id)
          .single();

        if (leadError || !lead) {
          throw new Error(
            `Failed to fetch lead data: ${leadError?.message || "Lead not found"}`,
          );
        }

        leadData = lead as LeadData;
      }

      const companyData = company as CompanyData;
      const ownerData = owner as UserData;
      const branding = await getCompanyBranding(companyData.id, companyData.name);

      const sender = {
        email: serverEnv.brevoSenderEmail as string,
        name: branding.companyName || (serverEnv.brevoSenderName as string),
      };

      const companyEmail = normalizeEmail(companyData.email);
      const companyNotificationEmail = normalizeEmail(companyData.notification_email);
      const ownerEmail = normalizeEmail(ownerData.email);
      const leadEmail = normalizeEmail(leadData?.email);

      let brevoPayload: BrevoEmailPayload;

      if (item.notification_type === "customer_confirmation") {
        if (!leadData) {
          throw new Error("Missing lead data for customer_confirmation.");
        }

        if (!leadEmail || !isValidEmail(leadEmail)) {
          throw new Error(
            "Missing or invalid recipient email for customer_confirmation (lead.email).",
          );
        }

        const rendered = composeTransactionalEmail(
          "customer_confirmation",
          {
            lead_email: leadEmail,
            lead_inquiry_type: leadData.inquiry_type,
            lead_message: leadData.notes,
            lead_name: getLeadFullName(leadData) ?? "Kunde",
            lead_phone: leadData.phone,
          },
          {
            companyName: branding.companyName,
            logoUrl: branding.logoUrl,
            primaryColor: branding.primaryColor,
            signature: branding.signature,
          },
          { market },
        );

        const replyToCandidate =
          (branding.email && isValidEmail(branding.email) && branding.email) ||
          (companyEmail && isValidEmail(companyEmail) && companyEmail) ||
          (ownerEmail && isValidEmail(ownerEmail) && ownerEmail) ||
          null;

        brevoPayload = {
          sender,
          to: [
            {
              email: leadEmail,
              name: getLeadFullName(leadData) ?? undefined,
            },
          ],
          subject: rendered.subject,
          htmlContent: rendered.htmlContent,
          ...(replyToCandidate
            ? {
                replyTo: {
                  email: replyToCandidate,
                  name: companyData.contact_person ?? companyData.name ?? undefined,
                },
              }
            : {}),
        };
      } else if (item.notification_type === "owner_new_lead") {
        if (!leadData) {
          throw new Error("Missing lead data for owner_new_lead.");
        }

        const rendered = composeTransactionalEmail(
          "new_inquiry",
          {
            lead_email: leadEmail,
            lead_inquiry_type: leadData.inquiry_type,
            lead_message: leadData.notes,
            lead_name: getLeadFullName(leadData) ?? "Nicht angegeben",
            lead_phone: leadData.phone,
          },
          {
            companyName: branding.companyName,
            logoUrl: branding.logoUrl,
            primaryColor: branding.primaryColor,
            signature: branding.signature,
          },
          { market },
        );

        const ownerRecipientEmail =
          (companyNotificationEmail && isValidEmail(companyNotificationEmail) && !isBlockedOwnerRecipientEmail(companyNotificationEmail) && companyNotificationEmail) ||
          (branding.email && isValidEmail(branding.email) && !isBlockedOwnerRecipientEmail(branding.email) && branding.email) ||
          (companyEmail && isValidEmail(companyEmail) && !isBlockedOwnerRecipientEmail(companyEmail) && companyEmail) ||
          null;

        if (!ownerRecipientEmail) {
          throw new Error(
            "Missing or invalid recipient email for owner_new_lead. Please set a valid Benachrichtigungs-E-Mail or company email (non-.local).",
          );
        }

        brevoPayload = {
          sender,
          to: [
            {
              email: ownerRecipientEmail,
              name: companyData.contact_person ?? ownerData.full_name ?? undefined,
            },
          ],
          subject: rendered.subject,
          htmlContent: rendered.htmlContent,
          ...(leadEmail && isValidEmail(leadEmail)
            ? {
                replyTo: {
                  email: leadEmail,
                  name: getLeadFullName(leadData) ?? undefined,
                },
              }
            : {}),
        };
      } else if (
        item.notification_type === "trial_ends_15_days" ||
        item.notification_type === "trial_ends_23_days" ||
        item.notification_type === "trial_ends_27_days" ||
        item.notification_type === "trial_ends_29_days"
      ) {
        const reminderTemplateType = item.notification_type as
          | "trial_ends_15_days"
          | "trial_ends_23_days"
          | "trial_ends_27_days"
          | "trial_ends_29_days";

        const recipientEmail =
          (ownerEmail && isValidEmail(ownerEmail) && ownerEmail) ||
          (companyNotificationEmail && isValidEmail(companyNotificationEmail) && companyNotificationEmail) ||
          (companyEmail && isValidEmail(companyEmail) && companyEmail) ||
          null;

        if (!recipientEmail) {
          throw new Error(
            `Missing or invalid recipient email for ${item.notification_type}.`,
          );
        }

        const rendered = composeTransactionalEmail(
          reminderTemplateType,
          {
            name: ownerData.full_name ?? "Customer",
            company_name: companyData.name,
            billing_url: `${market === "us" ? "https://varnito.com" : "https://varnito.de"}/dashboard/billing`,
          },
          {
            companyName: branding.companyName,
            logoUrl: branding.logoUrl,
            primaryColor: branding.primaryColor,
            signature: branding.signature,
          },
          { market },
        );

        brevoPayload = {
          sender,
          to: [{ email: recipientEmail, name: ownerData.full_name ?? companyData.name ?? undefined }],
          subject: rendered.subject,
          htmlContent: rendered.htmlContent,
        };
      } else {
        throw new Error(`Unsupported notification type: ${item.notification_type}`);
      }

      const brevoResponse = await fetch(BREVO_SMTP_EMAIL_ENDPOINT, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "api-key": serverEnv.brevoApiKey as string,
          idempotencyKey: item.id,
        },
        body: JSON.stringify(brevoPayload),
      });

      const updateNow = new Date().toISOString();

      if (brevoResponse.ok) {
        let providerMessageId: string | null = null;

        try {
          const parsed = (await brevoResponse.json()) as { messageId?: unknown };
          providerMessageId =
            typeof parsed.messageId === "string" && parsed.messageId.trim().length > 0
              ? parsed.messageId.trim()
              : null;
        } catch {
          providerMessageId = null;
        }

        const { error: updateError } = await supabase
          .from("notification_queue")
          .update({
            status: "sent",
            sent_at: updateNow,
            updated_at: updateNow,
            processing_started_at: null,
            error_message: null,
            provider_message_id: providerMessageId,
          })
          .eq("id", item.id)
          .eq("status", "processing");

        if (updateError) {
          throw updateError;
        }

        processedCount += 1;
        processedIds.push(item.id);
        results.push({
          id: item.id,
          notification_type: item.notification_type,
          status: "sent",
        });

        if (item.notification_type === "owner_new_lead") {
          const leadIdForPush = item.lead_id;
          if (!leadIdForPush) {
            throw new Error("Missing lead_id for owner_new_lead push notifications.");
          }

          try {
            await Promise.allSettled([
              sendLeadPushNotificationsForCompany({
                companyId: item.company_id,
                leadId: leadIdForPush,
              }),
              sendMobilePushNotificationsForCompany({
                companyId: item.company_id,
                leadId: leadIdForPush,
              }),
            ]);
          } catch (pushError) {
            console.warn("Push notification delivery could not be completed.", {
              companyId: item.company_id,
              leadId: leadIdForPush,
              message: pushError instanceof Error ? pushError.message : "Unknown error",
            });
          }
        }
        continue;
      }

      const brevoErrorDetails = await extractBrevoErrorDetails(brevoResponse);
      const brevoCode = brevoErrorDetails.code?.toLowerCase() ?? null;

      if (brevoCode === "duplicate_parameter") {
        const { error: updateError } = await supabase
          .from("notification_queue")
          .update({
            status: "sent",
            sent_at: updateNow,
            updated_at: updateNow,
            processing_started_at: null,
            error_message: null,
          })
          .eq("id", item.id)
          .eq("status", "processing");

        if (updateError) {
          throw updateError;
        }

        processedCount += 1;
        processedIds.push(item.id);
        results.push({
          id: item.id,
          notification_type: item.notification_type,
          status: "sent",
        });
        continue;
      }

      errorMessage = formatBrevoErrorMessage(brevoResponse.status, brevoErrorDetails);

      if (isTemporaryBrevoHttpFailure(brevoResponse.status) && canRetry) {
        const retryScheduledFor = getRetryScheduledFor(attemptCount);

        const { error: updateError } = await supabase
          .from("notification_queue")
          .update({
            status: "pending",
            scheduled_for: retryScheduledFor,
            updated_at: updateNow,
            processing_started_at: null,
            error_message: errorMessage,
          })
          .eq("id", item.id)
          .eq("status", "processing");

        if (updateError) {
          throw updateError;
        }

        failedCount += 1;
        results.push({
          id: item.id,
          notification_type: item.notification_type,
          status: "failed",
          error_message: errorMessage,
        });
        continue;
      }

      const { error: updateError } = await supabase
        .from("notification_queue")
        .update({
          status: "failed",
          updated_at: updateNow,
          processing_started_at: null,
          error_message: errorMessage,
        })
        .eq("id", item.id)
        .eq("status", "processing");

      if (updateError) {
        throw updateError;
      }

      failedCount += 1;
      results.push({
        id: item.id,
        notification_type: item.notification_type,
        status: "failed",
        error_message: errorMessage,
      });
    } catch (error) {
      const caughtMessage = error instanceof Error ? error.message : "Unknown error";
      const updateNow = new Date().toISOString();

      const attemptCount = item.attempt_count;
      const canRetry = attemptCount < MAX_TOTAL_ATTEMPTS;
      const isTemporaryNetworkError = error instanceof TypeError;

      if (isTemporaryNetworkError && canRetry) {
        const retryScheduledFor = getRetryScheduledFor(attemptCount);

        await supabase
          .from("notification_queue")
          .update({
            status: "pending",
            scheduled_for: retryScheduledFor,
            updated_at: updateNow,
            processing_started_at: null,
            error_message: `Temporary delivery error: ${caughtMessage}`,
          })
          .eq("id", item.id)
          .eq("status", "processing");

        failedCount += 1;
        results.push({
          id: item.id,
          notification_type: item.notification_type,
          status: "failed",
          error_message: `Temporary delivery error: ${caughtMessage}`,
        });
        continue;
      }

      await supabase
        .from("notification_queue")
        .update({
          status: "failed",
          updated_at: updateNow,
          processing_started_at: null,
          error_message: caughtMessage,
        })
        .eq("id", item.id)
        .eq("status", "processing");

      failedCount += 1;
      results.push({
        id: item.id,
        notification_type: item.notification_type,
        status: "failed",
        error_message: caughtMessage,
      });
    }
  }

  return jsonResponse(
    {
      ok: processedCount > 0 || failedCount === 0,
      processed: processedCount,
      failed: failedCount,
      skippedFuture,
      processedIds,
      results,
      message:
        failedCount > 0
          ? "Notification processing completed with partial failures."
          : "Notification processing completed.",
    },
    200,
  );
}
