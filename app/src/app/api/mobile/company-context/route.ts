import { NextResponse } from "next/server";

import { getMobileCompanyAccess } from "@/app/api/mobile/_access";

export const runtime = "nodejs";

const jsonResponse = (body: object, status: number) => NextResponse.json(body, { status });

export async function GET(request: Request) {
  const access = await getMobileCompanyAccess(request);

  if (access.status !== 200) {
    return jsonResponse(access.body, access.status);
  }

  return jsonResponse(access.body, 200);
}
