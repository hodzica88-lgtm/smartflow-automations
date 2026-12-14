import { timingSafeEqual } from "node:crypto";

import { syncPublishedBlogArticles } from "@/features/blog/service";
import { loadServerEnv } from "@/shared/config/env";

const INTERNAL_API_SECRET_HEADER = "x-internal-api-secret";

export const runtime = "nodejs";

const secretsMatch = (provided: string, expected: string) => {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
};

const jsonResponse = (body: object, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
    },
  });

export async function GET(request: Request) {
  const env = loadServerEnv();

  if (!env.internalApiSecret) {
    return jsonResponse({ ok: false, message: "Blog sync secret is not configured." }, 500);
  }

  const provided = request.headers.get(INTERNAL_API_SECRET_HEADER);
  if (!provided || !secretsMatch(provided, env.internalApiSecret)) {
    return jsonResponse({ ok: false, message: "Unauthorized." }, 401);
  }

  try {
    const articles = await syncPublishedBlogArticles();

    return jsonResponse(
      {
        ok: true,
        syncedAt: new Date().toISOString(),
        count: articles.length,
      },
      200,
    );
  } catch {
    return jsonResponse({ ok: false, message: "Blog sync failed." }, 502);
  }
}

export async function POST(request: Request) {
  return GET(request);
}
