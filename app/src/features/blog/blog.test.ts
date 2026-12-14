import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/shared/lib/supabase/server", () => ({ createSupabaseServiceRoleClient: vi.fn() }));
vi.mock("@/shared/config/env", () => ({ loadServerEnv: vi.fn(() => ({})) }));

import { buildTableOfContents, decorateHeadingsWithIds, sanitizeBlogHtml } from "./render";
import { normalizeHeyCatchArticle } from "./service";

const baseArticle = {
  id: "a1",
  slug: "hello",
  title: "Hello",
  content_html: "<p>Hi</p>",
  status: "published",
  approved: true,
  language: "en",
};

describe("HeyCatch article filtering", () => {
  it("accepts approved, published English articles", () => {
    expect(normalizeHeyCatchArticle(baseArticle)?.language).toBe("en");
  });

  it("rejects unapproved, unpublished and non-English articles", () => {
    expect(normalizeHeyCatchArticle({ ...baseArticle, approved: false, status: "published" })).toBeNull();
    expect(normalizeHeyCatchArticle({ ...baseArticle, status: "draft", approved: true })).toBeNull();
    expect(normalizeHeyCatchArticle({ ...baseArticle, status: "approved" })).toBeNull();
    expect(normalizeHeyCatchArticle({ ...baseArticle, language: "de" })).toBeNull();
    expect(normalizeHeyCatchArticle({ ...baseArticle, language: undefined })).toBeNull();
  });
});

describe("blog rendering helpers", () => {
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
