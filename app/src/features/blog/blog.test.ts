import { describe, expect, it, vi } from "vitest";

import { createSupabaseServiceRoleClient } from "@/shared/lib/supabase/server";

vi.mock("server-only", () => ({}));
vi.mock("@/shared/lib/supabase/server", () => ({ createSupabaseServiceRoleClient: vi.fn() }));
vi.mock("@/shared/config/env", () => ({ loadServerEnv: vi.fn(() => ({})) }));

import { buildTableOfContents, decorateHeadingsWithIds, getAbsoluteBlogImageUrl, sanitizeBlogHtml } from "./render";
import { normalizeHeyCatchArticle, syncBlogArticlesToStore } from "./service";

const baseArticle = {
  id: "a1",
  slug: "hello",
  title: "Hello",
  content_html: "<p>Hi</p>",
  published: "2026-12-14",
  language: "en",
};

describe("HeyCatch article filtering", () => {
  it("accepts valid published English articles from the real API shape", () => {
    expect(normalizeHeyCatchArticle(baseArticle)?.language).toBe("en");
    expect(normalizeHeyCatchArticle({
      ...baseArticle,
      meta_description: "Helpful advice",
      hero_image_url: "https://img.example.com/1.png",
      jsonLd: { "@context": "https://schema.org" },
    })?.coverImageUrl).toBe("https://img.example.com/1.png");
    expect(normalizeHeyCatchArticle({
      ...baseArticle,
      published: "2026-12-14",
      content_html: "<p>Hi</p>",
    })?.excerpt).toBe("");
  });

  it("rejects unapproved, unpublished and non-English articles with actual API values", () => {
    expect(normalizeHeyCatchArticle({ ...baseArticle, published: "" })).toBeNull();
    expect(normalizeHeyCatchArticle({ ...baseArticle, status: "draft", approved: true })).toBeNull();
    expect(normalizeHeyCatchArticle({ ...baseArticle, status: "rejected" })).toBeNull();
    expect(normalizeHeyCatchArticle({ ...baseArticle, language: "de" })).toBeNull();
    expect(normalizeHeyCatchArticle({ ...baseArticle, language: undefined })).toBeNull();
  });

  it("stores a valid synced article from overview and nested detail payload", async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });
    vi.mocked(createSupabaseServiceRoleClient).mockReturnValue({
      from: () => ({ upsert }),
    } as unknown as ReturnType<typeof createSupabaseServiceRoleClient>);

    await syncBlogArticlesToStore([
      {
        id: "a1",
        slug: "hello",
        title: "Hello",
        excerpt: "Helpful advice",
        contentHtml: "<p>Hi</p>",
        publishedAt: "2026-12-14",
        updatedAt: "2026-12-14",
        coverImageUrl: "https://img.example.com/1.png",
        language: "en",
        isPublished: true,
      },
    ]);

    expect(upsert).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          slug: "hello",
          language: "en",
          is_published: true,
        }),
      ]),
      { onConflict: "slug" },
    );
  });
});

describe("blog rendering helpers", () => {
  it("creates absolute blog image URLs and preserves fallback branding", () => {
    expect(getAbsoluteBlogImageUrl("/images/article.webp", "https://varnito.com"))
      .toBe("https://varnito.com/images/article.webp");
    expect(getAbsoluteBlogImageUrl(undefined, "https://varnito.com"))
      .toBe("https://varnito.com/varnito-gold-emblem.png");
  });

  it("sanitizes external HTML while preserving article structure", () => {
    const output = sanitizeBlogHtml(`
      <h2>Overview</h2>
      <p>Welcome <a href="https://example.com" target="_blank">here</a>.</p>
      <script>alert('hi')</script>
      <img src="https://example.com/hero.png" alt="Hero image" />
      <div onclick="evil()">Unsafe</div>
    `);

    expect(output).toContain("<h2");
    expect(output).toContain("https://example.com");
    expect(output).not.toContain("<script");
    expect(output).not.toContain("onclick=");
  });

  it("adds ids and builds a table of contents without FAQ headings", () => {
    const html = decorateHeadingsWithIds(`
      <h2>Why automation matters</h2>
      <p>Intro</p>
      <h3>Frequently asked questions</h3>
      <p>Hidden</p>
      <h3>How to get started</h3>
      <p>Next</p>
    `);

    const toc = buildTableOfContents(html);

    expect(html).toContain('id="why-automation-matters"');
    expect(html).toContain('id="how-to-get-started"');
    expect(html).not.toContain('id="frequently-asked-questions"');
    expect(toc.map((entry) => entry.title)).toEqual([
      "Why automation matters",
      "How to get started",
    ]);
  });
});
