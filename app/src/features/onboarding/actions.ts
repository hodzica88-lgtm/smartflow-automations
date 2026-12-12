"use server";

import { redirect } from "next/navigation";

import { ensureUserProfile } from "@/features/auth/profile";
import { trackAnalyticsEvent } from "@/features/analytics/events";
import { recordCompanyAuditLog } from "@/features/audit-log/service";
import { BILLING_ROUTE } from "@/features/billing/service";
import { parseAverageOrderValue } from "@/features/customer-value/service";
import { normalizeGrowthSource } from "@/features/analytics/growth";
import { addMissingIndustryTemplateInquiryTypes } from "@/features/inquiry-types/service";
import { getDefaultPostLoginPath, isOperatorUser } from "@/features/auth/redirects";
import { getUserCompanyState } from "@/features/onboarding/company";
import {
  checkCompanyTrialDomainUsage,
  getCompanyDomainKey,
  reserveCompanyTrialDomain,
} from "@/features/company-domain/service";
import { getMarketCopy } from "@/shared/i18n/copy";
import { getRequestMarket } from "@/shared/i18n/request";
import { INDUSTRY_OPTIONS, isSupportedIndustry } from "@/shared/config/inquiryTypes";
import {
  createSupabaseServerClient,
  createSupabaseServiceRoleClient,
} from "@/shared/lib/supabase/server";

const timeZones = [
  "Europe/Berlin",
  "Europe/Vienna",
  "Europe/Zurich",
] as const;
const industryOptions = INDUSTRY_OPTIONS;
const getStringValue = (formData: FormData, key: string) => {
  const value = formData.get(key);

  return typeof value === "string" ? value.trim() : "";
};

const redirectWithError = (message: string): never => {
  redirect(`/onboarding?error=${encodeURIComponent(message)}`);
};

const isValidEmail = (email: string) => /\S+@\S+\.\S+/.test(email);

const persistAcquisitionAttribution = async ({
  companyId,
  source,
  market,
}: {
  companyId: string;
  source?: string | null;
  market: "de" | "us";
}) => {
  const normalizedSource = normalizeGrowthSource(source ?? null);
  const supabase = createSupabaseServiceRoleClient();

  const { data: existing, error: existingError } = await supabase
    .from("analytics_events")
    .select("id")
    .eq("company_id", companyId)
    .eq("event_name", "acquisition_attributed")
    .limit(1)
    .maybeSingle();

  if (existingError) {
    throw existingError;
  }

  if (existing) {
    return;
  }

  const { error: insertError } = await supabase.from("analytics_events").insert({
    event_name: "acquisition_attributed",
    market,
    company_id: companyId,
    is_authenticated: true,
    metadata: {
      source: normalizedSource,
    },
  });

  if (insertError) {
    throw insertError;
  }
};

const isValidWebsite = (website: string) => {
  if (!website) {
    return false;
  }

  const normalized = getCompanyDomainKey(website);
  return Boolean(normalized);
};

export const completeOnboardingAction = async (formData: FormData) => {
  let market: "de" | "us" = "de";

  try {
    market = (await getRequestMarket()).market;
  } catch {
    // Fallback to German defaults outside request scope.
  }

  const onboardingCopy = getMarketCopy(market).shared.auth;
  const source = getStringValue(formData, "source") || getStringValue(formData, "utm_source");
  const companyName = getStringValue(formData, "companyName");
  const contactPerson = getStringValue(formData, "contactPerson");
  const email = getStringValue(formData, "email");
  const phone = getStringValue(formData, "phone");
  const website = getStringValue(formData, "website");
  const industry = getStringValue(formData, "industry");
  const timezone = getStringValue(formData, "timezone");
  const businessHours = getStringValue(formData, "businessHours");
  const averageOrderValue = parseAverageOrderValue(
    getStringValue(formData, "averageOrderValue"),
  );

  if (!companyName || !contactPerson || !email || !phone || !timezone || !industry || !website) {
    redirectWithError(onboardingCopy.errors.missingRequired);
  }

  if (!averageOrderValue.ok) {
    return redirectWithError(onboardingCopy.errors.invalidAverageOrderValue);
  }

  if (averageOrderValue.cents === null) {
    return redirectWithError(onboardingCopy.errors.missingAverageOrderValue);
  }

  const averageOrderValueCents = averageOrderValue.cents;

  if (!isValidEmail(email)) {
    redirectWithError(onboardingCopy.errors.invalidEmail);
  }

  if (!timeZones.includes(timezone as (typeof timeZones)[number])) {
    redirectWithError(onboardingCopy.errors.invalidTimezone);
  }

  if (!industryOptions.includes(industry as (typeof industryOptions)[number]) || !isSupportedIndustry(industry)) {
    redirectWithError(onboardingCopy.errors.invalidIndustry);
  }

  if (!isValidWebsite(website)) {
    redirectWithError(onboardingCopy.errors.invalidWebsite);
  }

  const canonicalWebsite = getCompanyDomainKey(website);
  if (!canonicalWebsite) {
    redirectWithError(onboardingCopy.errors.invalidWebsite);
  }

  const domainUsage = await checkCompanyTrialDomainUsage({
    supabase: createSupabaseServiceRoleClient(),
    domain: canonicalWebsite ?? "",
  });

  if (domainUsage.used) {
    redirectWithError(
      market === "us"
        ? "This website is already registered for a free trial. Please use a different company website."
        : "Diese Website ist bereits für eine kostenlose Testphase registriert. Bitte verwenden Sie eine andere Firmenwebsite.",
    );
  }

  const authClient = await createSupabaseServerClient();
  const {
    data: { user },
  } = await authClient.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  try {
    await ensureUserProfile(user);
  } catch {
    redirectWithError(onboardingCopy.errors.profilePreparationFailed);
  }

  if (isOperatorUser(user)) {
    redirect(getDefaultPostLoginPath(user));
  }

  const existingCompany = await getUserCompanyState(user.id, { allowMember: true });

  if (existingCompany.companyId) {
    redirect(existingCompany.isOwner ? "/dashboard" : "/dashboard/leads");
  }

  if (existingCompany.role === "member" || existingCompany.role === "admin") {
    if (existingCompany.teamStatus === "pending") {
      redirect("/team/accept");
    }

    await authClient.auth.signOut();
      redirect(`/login?error=${encodeURIComponent(onboardingCopy.errors.inactiveMember)}`);
  }

  let createdCompanyId: string | null = null;
  let localTrialStarted = false;

  try {
    const supabase = createSupabaseServiceRoleClient();
    const { data: company, error: companyError } = await supabase
      .from("companies")
      .insert({
        business_hours: businessHours || null,
        contact_person: contactPerson,
        email,
        industry,
        name: companyName,
        owner_user_id: user.id,
        phone,
        timezone,
        website_url: canonicalWebsite || null,
      })
      .select("id")
      .single();

    if (companyError) {
      throw companyError;
    }

    const companyId = company.id;
    createdCompanyId = companyId;
    const { error: settingsError } = await supabase.from("settings").insert({
      company_id: companyId,
      average_order_value_cents: averageOrderValueCents,
    });

    if (settingsError) {
      throw settingsError;
    }

    const domainReservation = await reserveCompanyTrialDomain({
      supabase,
      companyId,
      market,
      website: canonicalWebsite ?? "",
    });

    const startLocalTrial = domainReservation.ok && domainReservation.reason === "reserved";

    const trialStartedAt = startLocalTrial ? new Date().toISOString() : null;
    const trialEndsAt = startLocalTrial ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() : null;

    const { error: subscriptionError } = await supabase.from("subscriptions").insert({
      company_id: companyId,
      status: startLocalTrial ? "trialing" : "inactive",
      trial_started_at: trialStartedAt,
      trial_ends_at: trialEndsAt,
      trial_used_at: trialStartedAt,
    });

    if (subscriptionError) {
      if (startLocalTrial) {
        await supabase.from("company_domain_registry").delete().eq("company_id", companyId);
      }
      throw subscriptionError;
    }

    if (!startLocalTrial && domainReservation.reason === "domain_used") {
      // Repeat free-trial domain use is blocked, but the company can still be created for a paid checkout.
      localTrialStarted = false;
    } else if (startLocalTrial) {
      localTrialStarted = true;
    }

    await addMissingIndustryTemplateInquiryTypes({
      supabase,
      companyId,
      industry,
    });

    const { error: profileError } = await supabase
      .from("users")
      .update({
        default_company_id: companyId,
        full_name: contactPerson,
      })
      .eq("id", user.id);

    if (profileError) {
      throw profileError;
    }

    if (!domainReservation.ok && domainReservation.reason !== "domain_used") {
      throw new Error("domain reservation failed");
    }

    await persistAcquisitionAttribution({
      companyId,
      source,
      market,
    });

    trackAnalyticsEvent({
      eventName: "company_created",
      market,
      companyId,
      isAuthenticated: true,
      metadata: {
        source: normalizeGrowthSource(source ?? null),
        industry,
        companyNameLength: companyName.length,
      },
    });

    if (localTrialStarted) {
      trackAnalyticsEvent({
        eventName: "trial_started",
        market,
        companyId,
        isAuthenticated: true,
        metadata: {
          source: normalizeGrowthSource(source ?? null),
          source_type: "local_trial",
          trial_days: 30,
        },
      });
    }

    await recordCompanyAuditLog({
      companyId,
      actorUserId: user.id,
      actorLabel: user.email ?? user.id,
      action: localTrialStarted ? "company_created_trial" : "company_created",
      details: {
        companyName,
        industry,
        acquisitionSource: normalizeGrowthSource(source ?? null),
        trialStarted: localTrialStarted,
      },
    });
  } catch {
    if (createdCompanyId) {
      const supabase = createSupabaseServiceRoleClient();
      await supabase.from("companies").delete().eq("id", createdCompanyId);
    }

    redirectWithError(onboardingCopy.errors.onboardingFailed);
  }

  redirect(localTrialStarted ? "/dashboard" : `${BILLING_ROUTE}?billing=no_subscription`);
};
