import { NextResponse } from "next/server";

import { getCompanyBillingSnapshot } from "@/features/billing/service";
import { getUserCompanyState } from "@/features/onboarding/company";
import { createSupabaseServerClient, createSupabaseServiceRoleClient } from "@/shared/lib/supabase/server";

export const runtime = "nodejs";

const jsonResponse = (body: object, status: number) => NextResponse.json(body, { status });

const getAuthenticatedUser = async () => {
  const authClient = await createSupabaseServerClient();
  const {
    data: { user },
  } = await authClient.auth.getUser();

  return user ?? null;
};

const normalizeOptionalText = (value: unknown, maxLength: number) => {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  return trimmed.length <= maxLength ? trimmed : null;
};

const normalizeToken = (value: unknown) => {
  const token = normalizeOptionalText(value, 512);
  if (!token) {
    return null;
  }

  const normalized = token.trim();
  if (normalized.length < 10) {
    return null;
  }

  return normalized;
};

const normalizePlatform = (value: unknown) => {
  const platform = normalizeOptionalText(value, 24);
  if (!platform) {
    return null;
  }

  return platform === "ios" || platform === "android" ? platform : null;
};

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return jsonResponse({ ok: false, message: "Nicht angemeldet." }, 401);
  }

  const companyState = await getUserCompanyState(user.id);
  if (!companyState.companyId) {
    return jsonResponse({ ok: false, message: "Firma nicht gefunden." }, 403);
  }

  const billing = await getCompanyBillingSnapshot(companyState.companyId);
  if (!billing.hasAppAccess) {
    return jsonResponse({ ok: false, message: "Billing muss zuerst aktiviert werden." }, 402);
  }

  const body = (await request.json().catch(() => null)) as {
    token?: unknown;
    platform?: unknown;
    deviceName?: unknown;
    userAgent?: unknown;
  } | null;

  const token = normalizeToken(body?.token);
  const platform = normalizePlatform(body?.platform);
  const deviceName = normalizeOptionalText(body?.deviceName, 120);
  const userAgent = normalizeOptionalText(body?.userAgent, 1024);

  if (!token || !platform) {
    return jsonResponse({ ok: false, message: "Ungültiger Mobil-Token." }, 400);
  }

  const supabase = createSupabaseServiceRoleClient();
  const { data: existing, error: existingError } = await supabase
    .from("mobile_push_tokens")
    .select("id, company_id, user_id, token, is_active")
    .eq("token", token)
    .maybeSingle();

  if (existingError) {
    return jsonResponse({ ok: false, message: "Mobil-Token konnte nicht gespeichert werden." }, 500);
  }

  if (existing && (existing.company_id !== companyState.companyId || existing.user_id !== user.id)) {
    return jsonResponse({ ok: false, message: "Mobil-Token gehört zu einem anderen Konto." }, 409);
  }

  const payload = {
    company_id: companyState.companyId,
    user_id: user.id,
    token,
    platform,
    device_name: deviceName,
    user_agent: userAgent,
    is_active: true,
    last_seen_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const { error } = existing
    ? await supabase.from("mobile_push_tokens").update(payload).eq("id", existing.id)
    : await supabase.from("mobile_push_tokens").insert({
        ...payload,
      });

  if (error) {
    return jsonResponse({ ok: false, message: "Mobil-Token konnte nicht gespeichert werden." }, 500);
  }

  return jsonResponse({ ok: true }, 200);
}

export async function DELETE(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return jsonResponse({ ok: false, message: "Nicht angemeldet." }, 401);
  }

  const companyState = await getUserCompanyState(user.id);
  if (!companyState.companyId) {
    return jsonResponse({ ok: false, message: "Firma nicht gefunden." }, 403);
  }

  const billing = await getCompanyBillingSnapshot(companyState.companyId);
  if (!billing.hasAppAccess) {
    return jsonResponse({ ok: false, message: "Billing muss zuerst aktiviert werden." }, 402);
  }

  const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
  const token = normalizeToken(body?.token);

  if (!token) {
    return jsonResponse({ ok: false, message: "Ungültiger Mobil-Token." }, 400);
  }

  const supabase = createSupabaseServiceRoleClient();
  const { data: existing, error: existingError } = await supabase
    .from("mobile_push_tokens")
    .select("id, company_id, user_id")
    .eq("token", token)
    .maybeSingle();

  if (existingError) {
    return jsonResponse({ ok: false, message: "Mobil-Token konnte nicht deaktiviert werden." }, 500);
  }

  if (!existing || existing.company_id !== companyState.companyId || existing.user_id !== user.id) {
    return jsonResponse({ ok: false, message: "Mobil-Token nicht gefunden." }, 404);
  }

  const { error } = await supabase
    .from("mobile_push_tokens")
    .update({ is_active: false, last_seen_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", existing.id);

  if (error) {
    return jsonResponse({ ok: false, message: "Mobil-Token konnte nicht deaktiviert werden." }, 500);
  }

  return jsonResponse({ ok: true }, 200);
}
