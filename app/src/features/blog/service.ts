import "server-only";

import { createSupabaseServiceRoleClient } from "@/shared/lib/supabase/server";
import { loadServerEnv } from "@/shared/config/env";

import { sanitizeJsonLdValue } from "./render";
import type { BlogArticle, HeyCatchArticleApiShape } from "./types";

const HEYCATCH_API_BASE = "https://api.heycatch.ai/v1";
const HEYCATCH_CACHE_SECONDS = 300;

const firstDefined = (...values: Array<string | undefined>) => {
  for (const value of values) {
    if (value && value.trim().length > 0) {
      return value.trim();
    }
  }

  return undefined;
};

const pickString = (...values: Array<string | undefined>) => firstDefined(...values);

const pickBoolean = (value: unknown) => {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    const normalized = value.toLowerCase();
    return normalized === "true" || normalized === "1" || normalized === "yes";
  }

  if (typeof value === "number") {
    return value === 1;
  }

  return false;
};

const normalizeAuthor = (value: unknown) => {
  if (typeof value === "string") {
    return value.trim();
  }

  if (value && typeof value === "object" && "name" in value && typeof value.name === "string") {
    return value.name.trim();
  }

  return undefined;
};

const normalizeJsonLd = (value: unknown): Record<string, unknown> | undefined => {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  const sanitized = sanitizeJsonLdValue(value);
  if (!sanitized || typeof sanitized !== "object" || Array.isArray(sanitized)) {
    return undefined;
  }

  return sanitized as Record<string, unknown>;
};

const isEnglishLanguage = (value: unknown) =>
  typeof value === "string" && /^en([-_][a-z]{2})?$/i.test(value.trim());

export const normalizeHeyCatchArticle = (rawArticle: HeyCatchArticleApiShape): BlogArticle | null => {
  const slug = pickString(rawArticle.slug, rawArticle.seo?.title, rawArticle.title);
  const title = pickString(rawArticle.title, rawArticle.seo?.title, rawArticle.slug);
  const excerpt = pickString(
    rawArticle.excerpt,
    rawArticle.summary,
    rawArticle.description,
    rawArticle.seo?.description,
  );
  const contentHtml = pickString(
    rawArticle.content_html,
    rawArticle.contentHtml,
  );

  if (!slug || !title || !contentHtml) {
    return null;
  }

  const isApproved =
    pickBoolean(rawArticle.approved) ||
    pickBoolean(rawArticle.is_approved) ||
    pickBoolean(rawArticle.isApproved) ||
    rawArticle.approval_status === "approved" ||
    rawArticle.approvalStatus === "approved" ||
    rawArticle.review_status === "approved" ||
    rawArticle.reviewStatus === "approved" ||
    (typeof rawArticle.approval_status === "string" && rawArticle.approval_status.toLowerCase() === "published") ||
    (typeof rawArticle.review_status === "string" && rawArticle.review_status.toLowerCase() === "published") ||
    (typeof rawArticle.status === "string" && (rawArticle.status.toLowerCase() === "approved" || rawArticle.status.toLowerCase() === "published" || rawArticle.status.toLowerCase() === "live"));

  const isPublished =
    pickBoolean(rawArticle.published) ||
    pickBoolean(rawArticle.is_published) ||
    rawArticle.status === "published" ||
    rawArticle.status === "live";

  // An explicit "not approved" flag always wins over a published status.
  const isExplicitlyUnapproved = [rawArticle.approved, rawArticle.is_approved, rawArticle.isApproved].some(
    (flag) => flag !== undefined && flag !== null && !pickBoolean(flag),
  );

  if (!isPublished || !isApproved || isExplicitlyUnapproved || !isEnglishLanguage(rawArticle.language)) {
    return null;
  }

  const updatedAt = pickString(rawArticle.updated, rawArticle.updated_at, rawArticle.published_at, rawArticle.created_at);
  const publishedAt = pickString(rawArticle.published_at, rawArticle.publishedAt, rawArticle.updated, rawArticle.updated_at);

  return {
    id: pickString(rawArticle.id, slug) ?? slug,
    slug,
    title: title.trim(),
    excerpt: excerpt ?? "",
    contentHtml,
    coverImageUrl: pickString(
      rawArticle.cover_image_url,
      rawArticle.coverImageUrl,
      rawArticle.featured_image,
    ),
    authorName: normalizeAuthor(rawArticle.author) ?? pickString(rawArticle.author_name),
    publishedAt: publishedAt,
    updatedAt: updatedAt ?? publishedAt,
    canonicalUrl: pickString(rawArticle.canonical_url, rawArticle.canonicalUrl),
    readTimeMinutes:
      typeof rawArticle.read_time === "number"
        ? rawArticle.read_time
        : typeof rawArticle.readTime === "number"
          ? rawArticle.readTime
          : typeof rawArticle.read_time_minutes === "number"
            ? rawArticle.read_time_minutes
            : undefined,
    language: "en",
    jsonLd: normalizeJsonLd(rawArticle.jsonLd ?? rawArticle.json_ld),
    sourceUrl: pickString(rawArticle.url),
    isPublished: true,
  };
};

const getHeyCatchApiKey = () => loadServerEnv().heycatchApiKey?.trim();

const fetchHeyCatchJson = async <T>(url: string): Promise<T | null> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal: controller.signal,
      next: {
        revalidate: HEYCATCH_CACHE_SECONDS,
      },
    });

    if (!response.ok) {
      return null;
    }

    try {
      return (await response.json()) as T;
    } catch {
      return null;
    }
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
};

const mapApiCollection = (payload: unknown): HeyCatchArticleApiShape[] => {
  if (Array.isArray(payload)) {
    return payload as HeyCatchArticleApiShape[];
  }

  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    if (Array.isArray(record.articles)) {
      return record.articles as HeyCatchArticleApiShape[];
    }

    if (Array.isArray(record.data)) {
      return record.data as HeyCatchArticleApiShape[];
    }

    if (Array.isArray(record.results)) {
      return record.results as HeyCatchArticleApiShape[];
    }
  }

  return [];
};

const mapStoredRowsToArticles = (rows: Array<Record<string, unknown>>): BlogArticle[] =>
  rows
    .map((row) => ({
      id: String(row.id ?? row.slug ?? ""),
      slug: String(row.slug ?? ""),
      title: String(row.title ?? ""),
      excerpt: row.excerpt ? String(row.excerpt) : "",
      contentHtml: String(row.content_html ?? ""),
      coverImageUrl: row.cover_image_url ? String(row.cover_image_url) : undefined,
      authorName: row.author_name ? String(row.author_name) : undefined,
      publishedAt: row.published_at ? String(row.published_at) : undefined,
      updatedAt: row.updated_at ? String(row.updated_at) : undefined,
      canonicalUrl: row.canonical_url ? String(row.canonical_url) : undefined,
      readTimeMinutes: typeof row.read_time_minutes === "number" ? row.read_time_minutes : undefined,
      language: row.language ? String(row.language) : undefined,
      jsonLd: row.json_ld && typeof row.json_ld === "object" ? (row.json_ld as Record<string, unknown>) : undefined,
      sourceUrl: row.source_url ? String(row.source_url) : undefined,
      isPublished: Boolean(row.is_published),
    }))
    .filter((article) => article.slug && article.title && article.contentHtml && article.isPublished);

export const syncBlogArticlesToStore = async (articles: BlogArticle[]) => {
  if (!articles.length) {
    return;
  }

  const supabase = createSupabaseServiceRoleClient();
  const rows = articles.map((article) => ({
    id: article.id,
    source_id: article.id,
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt,
    content_html: article.contentHtml,
    cover_image_url: article.coverImageUrl ?? null,
    author_name: article.authorName ?? null,
    published_at: article.publishedAt ?? article.updatedAt ?? new Date().toISOString(),
    updated_at: article.updatedAt ?? article.publishedAt ?? new Date().toISOString(),
    canonical_url: article.canonicalUrl ?? null,
    is_published: true,
    read_time_minutes: article.readTimeMinutes ?? null,
    language: article.language ?? "en",
    json_ld: article.jsonLd ?? {},
    source_url: article.sourceUrl ?? null,
  }));

  const { error } = await supabase
    .from("blog_articles")
    .upsert(rows, { onConflict: "slug" });

  if (error) {
    throw new Error("Failed to store blog articles.");
  }
};

export const getStoredPublicBlogArticles = async () => {
  try {
    const supabase = createSupabaseServiceRoleClient();
    const { data, error } = await supabase
      .from("blog_articles")
      .select("*")
      .eq("is_published", true)
      .eq("language", "en")
      .order("published_at", { ascending: false })
      .limit(50);

    if (error) {
      return [];
    }

    return mapStoredRowsToArticles((data ?? []) as Array<Record<string, unknown>>);
  } catch {
    return [];
  }
};

export const getStoredPublicBlogArticleBySlug = async (slug: string) => {
  try {
    const supabase = createSupabaseServiceRoleClient();
    const { data, error } = await supabase
      .from("blog_articles")
      .select("*")
      .eq("slug", slug)
      .eq("is_published", true)
      .eq("language", "en")
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    const [article] = mapStoredRowsToArticles([data as Record<string, unknown>]);
    return article ?? null;
  } catch {
    return null;
  }
};

// Returns null when HeyCatch is unreachable or unconfigured, so callers can tell that apart from "no articles".
const loadPublishedArticlesFromApi = async (): Promise<BlogArticle[] | null> => {
  const apiKey = getHeyCatchApiKey();
  if (!apiKey) {
    return null;
  }

  const url = new URL(`${HEYCATCH_API_BASE}/articles`);
  url.searchParams.set("key", apiKey);
  url.searchParams.set("limit", "50");
  url.searchParams.set("offset", "0");

  const payload = await fetchHeyCatchJson<unknown>(url.toString());
  if (payload === null) {
    return null;
  }

  return Array.from(
    new Map(
      mapApiCollection(payload)
        .map((article) => normalizeHeyCatchArticle(article))
        .filter((article): article is BlogArticle => Boolean(article))
        .map((article) => [article.slug, article] as const),
    ).values(),
  ).sort((left, right) => {
    const leftTime = new Date(left.publishedAt ?? left.updatedAt ?? 0).getTime();
    const rightTime = new Date(right.publishedAt ?? right.updatedAt ?? 0).getTime();
    return rightTime - leftTime;
  });

};

export const fetchPublishedBlogArticles = async (): Promise<BlogArticle[]> => {
  const articles = await loadPublishedArticlesFromApi();
  if (!articles) {
    return [];
  }

  try {
    await syncBlogArticlesToStore(articles);
  } catch {
    // Still render the fetched articles; the next sync retries storing them.
  }

  return articles;
};

export const fetchBlogArticleBySlug = async (slug: string): Promise<BlogArticle | null> => {
  const storedArticle = await getStoredPublicBlogArticleBySlug(slug);
  if (storedArticle) {
    return storedArticle;
  }

  const apiKey = getHeyCatchApiKey();
  if (!apiKey) {
    return null;
  }

  const url = new URL(`${HEYCATCH_API_BASE}/articles/${encodeURIComponent(slug)}`);
  url.searchParams.set("key", apiKey);

  const payload = await fetchHeyCatchJson<unknown>(url.toString());
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const normalized = normalizeHeyCatchArticle(payload as HeyCatchArticleApiShape);
  if (!normalized) {
    return null;
  }

  if (!normalized.isPublished) {
    return null;
  }

  try {
    await syncBlogArticlesToStore([normalized]);
  } catch {
    // Serving the article does not depend on the store write succeeding.
  }

  return normalized;
};

export const getPublicBlogArticles = async () => {
  const storedArticles = await getStoredPublicBlogArticles();
  if (storedArticles.length > 0) {
    return storedArticles;
  }

  return fetchPublishedBlogArticles();
};

// Articles are only ever added or updated here, never unpublished or deleted: HeyCatch permits
// continued publication of stored articles after the subscription ends.
export const syncPublishedBlogArticles = async () => {
  const articles = await loadPublishedArticlesFromApi();
  if (!articles) {
    throw new Error("HeyCatch articles could not be loaded.");
  }

  await syncBlogArticlesToStore(articles);
  return articles;
};
