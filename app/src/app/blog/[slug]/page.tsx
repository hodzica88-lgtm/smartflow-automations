/* eslint-disable @next/next/no-img-element */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { fetchBlogArticleBySlug, getStoredPublicBlogArticleBySlug } from "@/features/blog/service";
import { buildTableOfContents, decorateHeadingsWithIds, sanitizeBlogHtml } from "@/features/blog/render";
import { getRequestMarket } from "@/shared/i18n/request";
import VarnitoLogo from "@/shared/ui/VarnitoLogo";

import styles from "./page.module.css";

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { market, config } = await getRequestMarket();
  const { slug } = await params;

  if (market !== "us") {
    return {
      title: "Blog article",
      robots: { index: false, follow: false },
    };
  }

  const article = (await getStoredPublicBlogArticleBySlug(slug)) ?? (await fetchBlogArticleBySlug(slug));

  if (!article) {
    return {
      title: "Article not found",
      robots: { index: false, follow: false },
    };
  }

  const description = article.excerpt || "Read the latest Varnito article for practical growth insights.";

  return {
    title: article.title,
    description,
    alternates: {
      canonical: `${config.siteUrl}/blog/${article.slug}`,
    },
    openGraph: {
      title: article.title,
      description,
      url: `${config.siteUrl}/blog/${article.slug}`,
      type: "article",
      publishedTime: article.publishedAt ?? undefined,
      authors: article.authorName ? [article.authorName] : ["Varnito"],
      images: article.coverImageUrl ? [{ url: article.coverImageUrl, alt: article.title }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description,
    },
  };
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { market, config } = await getRequestMarket();

  if (market !== "us") {
    notFound();
  }

  const { slug } = await params;
  const article = (await getStoredPublicBlogArticleBySlug(slug)) ?? (await fetchBlogArticleBySlug(slug));

  if (!article) {
    notFound();
  }

  const contentHtml = decorateHeadingsWithIds(sanitizeBlogHtml(article.contentHtml));
  const toc = buildTableOfContents(contentHtml);
  const articleDate = article.publishedAt
    ? new Date(article.publishedAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Recently published";

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.excerpt || undefined,
    image: article.coverImageUrl || undefined,
    datePublished: article.publishedAt || undefined,
    dateModified: article.updatedAt || article.publishedAt || undefined,
    author: article.authorName ? { "@type": "Person", name: article.authorName } : { "@type": "Organization", name: "Varnito" },
    publisher: {
      "@type": "Organization",
      name: "Varnito",
      url: config.siteUrl,
      logo: `${config.siteUrl}/varnito-gold-emblem.png`,
    },
    mainEntityOfPage: `${config.siteUrl}/blog/${article.slug}`,
    url: `${config.siteUrl}/blog/${article.slug}`,
  };

  return (
    <main className={styles.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />

      <header className={styles.topBar}>
        <VarnitoLogo href="/" subtitle="Blog" />
        <nav className={styles.topActions} aria-label="Article navigation">
          <Link className={styles.secondaryButton} href="/blog">
            Back to blog
          </Link>
          <Link className={styles.primaryButton} href="/registrierung">
            Start your 30-day free trial
          </Link>
        </nav>
      </header>

      <article className={styles.articleShell}>
        <div className={styles.breadcrumbs}>
          <Link href="/blog">Blog</Link>
          <span aria-hidden="true">/</span>
          <span>{article.title}</span>
        </div>

        <header className={styles.articleHeader}>
          {article.coverImageUrl ? (
            <img src={article.coverImageUrl} alt={article.title} className={styles.coverImage} />
          ) : null}
          <div className={styles.headerCopy}>
            <p className={styles.kicker}>Varnito insights</p>
            <h1>{article.title}</h1>
            <div className={styles.metaRow}>
              <time dateTime={article.publishedAt ?? undefined}>{articleDate}</time>
              {article.authorName ? <span>By {article.authorName}</span> : null}
              {article.readTimeMinutes ? <span>{article.readTimeMinutes} min read</span> : null}
            </div>
            {article.excerpt ? <p className={styles.excerpt}>{article.excerpt}</p> : null}
          </div>
        </header>

        {toc.length > 0 ? (
          <aside className={styles.toc} aria-label="Table of contents">
            <h2>Contents</h2>
            <ul>
              {toc.map((item) => (
                <li key={item.id} style={{ marginLeft: `${(item.level - 1) * 14}px` }}>
                  <a href={`#${item.id}`}>{item.title}</a>
                </li>
              ))}
            </ul>
          </aside>
        ) : null}

        <div
          className={styles.content}
          dangerouslySetInnerHTML={{ __html: contentHtml }}
        />
      </article>
    </main>
  );
}
