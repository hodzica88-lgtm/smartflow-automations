import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getUser: vi.fn(), company: vi.fn(), billing: vi.fn(), operator: vi.fn(),
  primaryOwner: vi.fn(),
  from: vi.fn(), eq: vi.fn(), select: vi.fn(), update: vi.fn(), insert: vi.fn(),
  maybeSingle: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: { getUser: m.getUser } }) }));
vi.mock("@/shared/config/env", () => ({ publicEnv: { supabaseUrl: "https://example.supabase.co", supabaseAnonKey: "test-key" } }));
vi.mock("@/features/auth/redirects", () => ({ isOperatorUser: m.operator }));
vi.mock("@/features/auth/primary-account", () => ({ isPrimaryOwnerOperatorAccount: m.primaryOwner }));
vi.mock("@/features/onboarding/company", () => ({ getUserCompanyState: m.company }));
vi.mock("@/features/billing/service", () => ({ getCompanyBillingSnapshot: m.billing }));
vi.mock("@/shared/lib/supabase/server", () => ({ createSupabaseServiceRoleClient: () => ({ from: m.from }) }));

import { GET as context } from "./company-context/route";
import { GET as dashboard } from "./dashboard/route";
import { GET as notifications } from "./notifications/route";
import { GET as team } from "./team/route";
import { POST as push, DELETE as unpush } from "./push/route";
import { GET as ownerDashboard } from "./owner/dashboard/route";

const userId = "user-a";
const companyId = "company-a";
const validToken = "test-jwt";
const deviceToken = "ExponentPushToken[test-device]";
const get = (token = validToken) => new Request("http://localhost/api/mobile?companyId=company-b", { headers: { Authorization: `Bearer ${token}` } });
const change = (method: "POST" | "DELETE", token = validToken) => new Request("http://localhost/api/mobile/push", { method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ token: deviceToken, platform: "ios", companyId: "company-b" }) });
const dataRoutes = [dashboard, notifications, team];

beforeEach(() => {
  vi.resetAllMocks();
  m.getUser.mockResolvedValue({ data: { user: { id: userId } }, error: null });
  m.company.mockResolvedValue({ companyId, role: "owner", teamStatus: "active", isOwner: true });
  m.billing.mockResolvedValue({ hasAppAccess: true, status: "trialing" });
  m.operator.mockReturnValue(false);
  m.primaryOwner.mockReturnValue(false);
  const query = {
    select: m.select, eq: m.eq, is: vi.fn(), in: vi.fn(), order: vi.fn(), limit: vi.fn(),
    maybeSingle: m.maybeSingle, update: m.update, insert: m.insert,
    then: (resolve: (value: { data: unknown[]; error: null }) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve),
  };
  m.from.mockReturnValue(query);
  for (const fn of [m.select, m.eq, m.update, m.insert, query.is, query.in, query.order, query.limit]) fn.mockReturnValue(query);
  m.maybeSingle.mockResolvedValue({ data: null, error: null });
});

describe("Mobile access boundary (mocked dependencies, no production data)", () => {
  it("rejects missing credentials", async () => {
    for (const route of [context, ...dataRoutes]) expect((await route(new Request("http://localhost/api/mobile"))).status).toBe(401);
    expect(m.from).not.toHaveBeenCalled();
  });
  it("validates the explicit bearer token and rejects invalid credentials", async () => {
    m.getUser.mockResolvedValue({ data: { user: null }, error: { message: "invalid" } });
    expect((await context(get("bad-token"))).status).toBe(401);
    expect(m.getUser).toHaveBeenCalledWith("bad-token");
    expect(m.company).not.toHaveBeenCalled();
  });
  it("blocks a normal company owner after the trial has expired", async () => {
    m.billing.mockResolvedValue({ hasAppAccess: false, status: "trialing" });
    const response = await context(get());
    expect(await response.json()).toMatchObject({ isOwner: true, accessState: "blocked-access", hasAppAccess: false });
    for (const route of dataRoutes) expect((await route(get())).status).toBe(402);
    expect((await push(change("POST"))).status).toBe(402);
    expect(m.from).not.toHaveBeenCalled();
  });
  it("denies an authenticated user without an authorized company", async () => {
    m.company.mockResolvedValue({ companyId: null, role: "member", teamStatus: "pending", isOwner: false });
    for (const route of [context, ...dataRoutes]) expect((await route(get())).status).toBe(403);
    expect(m.from).not.toHaveBeenCalled();
  });
  it("scopes all customer reads to the server-authorized company, ignoring foreign request company IDs", async () => {
    for (const [route, column] of [[dashboard, "company_id"], [notifications, "company_id"], [team, "default_company_id"]] as const) {
      m.eq.mockClear();
      expect((await route(get())).status).toBe(200);
      expect(m.eq).toHaveBeenCalledWith(column, companyId);
      expect(m.eq).not.toHaveBeenCalledWith(column, "company-b");
    }
  });
  it("denies team access to a non-owner with active billing", async () => {
    m.company.mockResolvedValue({ companyId, role: "member", teamStatus: "active", isOwner: false });
    expect((await team(get())).status).toBe(403);
    expect(m.from).not.toHaveBeenCalled();
    expect((await dashboard(get())).status).toBe(200);
  });
  it("recognizes an actual operator without giving a company-less operator customer data", async () => {
    m.operator.mockReturnValue(true);
    m.company.mockResolvedValue({ companyId: null, role: null, teamStatus: null, isOwner: false });
    expect(await (await context(get())).json()).toMatchObject({ accessState: "platform-owner", companyId: null });
    for (const route of dataRoutes) expect((await route(get())).status).toBe(403);
    expect(m.from).not.toHaveBeenCalled();
  });
  it("denies the owner dashboard API to normal customer accounts", async () => {
    m.operator.mockReturnValue(false);
    m.primaryOwner.mockReturnValue(false);
    expect((await ownerDashboard(get())).status).toBe(403);
    expect(m.from).not.toHaveBeenCalled();
  });
  it("refuses registration of a device token owned by another user or company", async () => {
    m.maybeSingle.mockResolvedValue({ data: { id: "device-b", company_id: "company-b", user_id: "user-b" }, error: null });
    expect((await push(change("POST"))).status).toBe(409);
    expect(m.update).not.toHaveBeenCalled();
    expect(m.insert).not.toHaveBeenCalled();
  });
  it("allows owner-scoped token deactivation without billing access", async () => {
    m.billing.mockResolvedValue({ hasAppAccess: false });
    m.maybeSingle.mockResolvedValue({ data: { id: "device-a", company_id: companyId, user_id: userId }, error: null });
    expect((await unpush(change("DELETE"))).status).toBe(200);
    expect(m.billing).not.toHaveBeenCalled();
    expect(m.eq).toHaveBeenCalledWith("user_id", userId);
    expect(m.update).toHaveBeenCalledWith(expect.objectContaining({ is_active: false }));
  });
  it("refuses deactivation of another user's token", async () => {
    m.maybeSingle.mockResolvedValue({ data: { id: "device-b", user_id: "user-b" }, error: null });
    expect((await unpush(change("DELETE"))).status).toBe(404);
    expect(m.update).not.toHaveBeenCalled();
  });
});
