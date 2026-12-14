import type { MetadataRoute } from "next";

import { getPublicBlogArticles } from "@/features/blog/service";
import { SEO_INDEXABLE_PAGES } from "@/shared/config/site";
import { getRequestMarket } from "@/shared/i18n/request";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { config, market } = await getRequestMarket();
  const updatedAt = new Date();
  const staticPages = market === "us" ? [...SEO_INDEXABLE_PAGES, "/blog"] : SEO_INDEXABLE_PAGES;
  const blogArticles = market === "us" ? await getPublicBlogArticles() : [];

  return [
    ...staticPages.map((path) => {
      const frequency = path === "/" ? "weekly" : "yearly";
      return {
        url: `${config.siteUrl}${path}`,
        lastModified: updatedAt,
        changeFrequency: frequency,
        priority: path === "/" ? 1 : 0.6,
      } satisfies MetadataRoute.Sitemap[number];
    }),
    ...blogArticles.map((article) => ({
      url: `${config.siteUrl}/blog/${article.slug}`,
      lastModified: new Date(article.updatedAt ?? article.publishedAt ?? Date.now()),
      changeFrequency: "weekly",
      priority: 0.7,
    } satisfies MetadataRoute.Sitemap[number])),
  ];
}