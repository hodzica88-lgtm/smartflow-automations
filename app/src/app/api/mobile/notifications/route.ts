import { NextResponse } from "next/server";
import { getMobileCompanyAccess } from "@/app/api/mobile/_access";
import { createSupabaseServiceRoleClient } from "@/shared/lib/supabase/server";

export const runtime = "nodejs";
const jsonResponse = (body: object, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET(request: Request) {
  const access = await getMobileCompanyAccess(request);
  if (access.status !== 200) return jsonResponse(access.body, access.status);
  if (!access.body.companyId) return jsonResponse({ ok: false, message: "Kein gültiger Company-Kontext." }, 403);
  if (!access.body.hasAppAccess) return jsonResponse({ ok: false, message: "Kein freigeschalteter Zugang." }, 402);

  const supabase = createSupabaseServiceRoleClient();
  const { data, error: queryError } = await supabase
    .from("app_notifications")
    .select("id, company_id, title, message, type, created_at, is_read")
    .eq("company_id", access.body.companyId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (queryError) {
    return jsonResponse({ ok: false, message: "Die Mitteilungen konnten nicht geladen werden." }, 500);
  }

  return jsonResponse({ ok: true, data: data ?? [] }, 200);
}
