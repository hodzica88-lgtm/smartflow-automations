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
  if (!access.body.isOwner) return jsonResponse({ ok: false, message: "Keine Teamberechtigung." }, 403);

  const supabase = createSupabaseServiceRoleClient();
  const { data, error: queryError } = await supabase
    .from("users")
    .select("id, full_name, email, role, team_status, default_company_id")
    .eq("default_company_id", access.body.companyId)
    .in("role", ["owner", "admin", "member"])
    .order("created_at", { ascending: true });

  if (queryError) {
    return jsonResponse({ ok: false, message: "Die Teamdaten konnten nicht geladen werden." }, 500);
  }

  return jsonResponse({ ok: true, data: data ?? [] }, 200);
}
