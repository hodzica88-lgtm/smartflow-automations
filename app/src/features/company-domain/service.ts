import * as psl from "psl";

import type { createSupabaseServiceRoleClient } from "@/shared/lib/supabase/server";

type ServiceRoleSupabaseClient = ReturnType<typeof createSupabaseServiceRoleClient>;

export type CompanyDomainNormalization = {
  normalized: string | null;
  registrableDomain: string | null;
  isValid: boolean;
  raw: string;
};

const INVALID_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

export const normalizeCompanyDomain = (input: string): CompanyDomainNormalization => {
  const raw = input.trim();

  if (!raw) {
    return { normalized: null, registrableDomain: null, isValid: false, raw };
  }

  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;

  try {
    const parsed = new URL(candidate);
    const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");

    if (!hostname || INVALID_HOSTS.has(hostname) || hostname.includes(".local")) {
      return { normalized: null, registrableDomain: null, isValid: false, raw };
    }

    if (/^\d+(?:\.\d+){3}$/.test(hostname)) {
      return { normalized: null, registrableDomain: null, isValid: false, raw };
    }

    const parsedDomain = psl.parse(hostname) as { domain?: string };
    const registrableDomain = parsedDomain.domain?.toLowerCase() ?? hostname.toLowerCase();

    if (
      !registrableDomain ||
      registrableDomain.includes(" ") ||
      registrableDomain.startsWith(".") ||
      /^[0-9.]+$/.test(registrableDomain)
    ) {
      return { normalized: null, registrableDomain: null, isValid: false, raw };
    }

    const normalized = registrableDomain.replace(/^www\./, "");

    if (
      !normalized ||
      normalized.split(".").length < 2 ||
      normalized.includes("/") ||
      !/\.[a-z]{2,}(?:\.[a-z]{2,})?$/i.test(normalized)
    ) {
      return { normalized: null, registrableDomain: null, isValid: false, raw };
    }

    return {
      normalized,
      registrableDomain: normalized,
      isValid: true,
      raw,
    };
  } catch {
    return { normalized: null, registrableDomain: null, isValid: false, raw };
  }
};

export const getCompanyDomainKey = (input: string) => {
  const result = normalizeCompanyDomain(input);
  return result.isValid ? result.normalized : null;
};

export const checkCompanyTrialDomainUsage = async ({
  supabase,
  domain,
}: {
  supabase: ServiceRoleSupabaseClient;
  domain: string;
}) => {
  const normalized = normalizeCompanyDomain(domain);

  if (!normalized.isValid || !normalized.normalized) {
    return { used: false, reason: "invalid_domain" as const };
  }

  const { data, error } = await supabase
    .from("company_domain_registry")
    .select("id")
    .eq("domain_key", normalized.normalized)
    .limit(1)
    .maybeSingle();

  if (error) {
    return { used: false, reason: "database_error" as const, error };
  }

  return { used: Boolean(data), reason: data ? ("domain_used" as const) : ("available" as const) };
};

export const reserveCompanyTrialDomain = async ({
  supabase,
  companyId,
  market,
  website,
}: {
  supabase: ServiceRoleSupabaseClient;
  companyId: string;
  market: "de" | "us";
  website: string;
}) => {
  const domain = normalizeCompanyDomain(website);

  if (!domain.isValid || !domain.normalized) {
    return { ok: false, reason: "invalid_domain" as const };
  }

  const { error } = await supabase
    .from("company_domain_registry")
    .insert({
      company_id: companyId,
      domain_key: domain.normalized,
      market,
      status: "active",
      granted_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

  if (error) {
    const message = String(error.message ?? "").toLowerCase();
    const isDuplicate = /duplicate|unique/i.test(message) || error.code === "23505";

    return {
      ok: false,
      reason: isDuplicate ? ("domain_used" as const) : ("database_error" as const),
      error,
    };
  }

  return { ok: true, reason: "reserved" as const };
};
