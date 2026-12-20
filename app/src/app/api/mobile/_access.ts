import { isOperatorUser } from "@/features/auth/redirects";
import { isPrimaryOwnerOperatorAccount } from "@/features/auth/primary-account";
import { getCompanyBillingSnapshot } from "@/features/billing/service";
import { getUserCompanyState } from "@/features/onboarding/company";
import { publicEnv } from "@/shared/config/env";
import { createClient } from "@supabase/supabase-js";

export type MobileAccessState =
  | "platform-owner"
  | "active-access"
  | "blocked-access"
  | "technical-error";

export type MobileAccessContext = {
  ok: true;
  userId: string;
  companyId: string | null;
  role: string | null;
  teamStatus: string | null;
  isOwner: boolean;
  isPrimaryOwner: boolean;
  hasAppAccess: boolean;
  accessState: MobileAccessState;
  billingStatus: string | null;
};

export const getMobileAuthenticatedUser = async (request: Request) => {
  const accessToken = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (!accessToken) return null;

  const supabase = createClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: { user }, error } = await supabase.auth.getUser(accessToken);
  return error ? null : user;
};

export const getMobileCompanyAccess = async (request: Request) => {
  const user = await getMobileAuthenticatedUser(request);
  if (!user) {
    return { status: 401, body: { ok: false, message: "Nicht angemeldet." } } as const;
  }

  const isPlatformOwner = isOperatorUser(user);

  let companyState;

  try {
    companyState = await getUserCompanyState(user.id, { allowMember: true });
  } catch {
    return {
      status: 500,
      body: {
        ok: false,
        message: "Zugriffsprüfung fehlgeschlagen.",
      },
    } as const;
  }

  if (!isPlatformOwner && !companyState.companyId) {
    return {
      status: 403,
      body: {
        ok: false,
        message: "Kein gültiger Company-Kontext.",
      },
    } as const;
  }

  const companyId = companyState.companyId ?? null;
  const billing = companyId ? await getCompanyBillingSnapshot(companyId) : null;
  const isCompanyOwner = Boolean(companyState.isOwner);
  const hasAppAccess = isPlatformOwner || Boolean(billing?.hasAppAccess);
  const accessState: MobileAccessState = isPlatformOwner
    ? "platform-owner"
    : billing?.hasAppAccess
      ? "active-access"
      : "blocked-access";

  return {
    status: 200,
    body: {
      ok: true,
      userId: user.id,
      companyId,
      role: companyState.role,
      teamStatus: companyState.teamStatus,
      isOwner: isCompanyOwner,
      isPrimaryOwner: isPrimaryOwnerOperatorAccount(user.email),
      hasAppAccess,
      accessState,
      billingStatus: billing?.status ?? null,
    } satisfies MobileAccessContext,
  } as const;
};

export const resolveMobileAccessContext = async (request: Request) => getMobileCompanyAccess(request);
