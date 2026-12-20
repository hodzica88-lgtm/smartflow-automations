/* eslint-disable @next/next/no-img-element */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getPublicBlogArticles } from "@/features/blog/service";
import { getRequestMarket } from "@/shared/i18n/request";
import VarnitoLogo from "@/shared/ui/VarnitoLogo";

import styles from "./page.module.css";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const { config, market } = await getRequestMarket();

  if (market !== "us") {
    return {
      title: "Blog",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: "Blog: Local Business Growth Insights",
    description: "Insights and practical playbooks for local service businesses, growth, operations, and customer acquisition.",
    alternates: {
      canonical: `${config.siteUrl}/blog`,
    },
    openGraph: {
      title: "Varnito Blog: Local Business Growth Insights",
      description: "Insights and practical playbooks for local service businesses, growth, operations, and customer acquisition.",
      url: `${config.siteUrl}/blog`,
      type: "website",
      images: [{ url: `${config.siteUrl}/varnito-gold-emblem.png`, alt: "Varnito" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "Varnito Blog",
      description: "Insights and practical playbooks for local service businesses, growth, operations, and customer acquisition.",
    },
  };
}

export default async function BlogIndexPage() {
  const { market, config } = await getRequestMarket();

  if (market !== "us") {
    notFound();
  }

  const articles = await getPublicBlogArticles();

  return (
    <main className={styles.page}>
      <header className={styles.topBar}>
        <VarnitoLogo href="/" subtitle="Blog" />
        <nav className={styles.topActions} aria-label="Blog navigation">
          <Link className={styles.secondaryButton} href="/">
            Home
          </Link>
          <Link className={styles.primaryButton} href="/registrierung">
            Start your 30-day free trial
          </Link>
        </nav>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>Varnito insights</p>
          <h1>Explore practical growth playbooks</h1>
          <p className={styles.lead}>
            Learn how local service businesses win more bookings, streamline operations,
            and turn everyday customer conversations into predictable revenue.
          </p>
        </div>
      </section>

      <section className={styles.contents} aria-live="polite">
        {articles.length === 0 ? (
          <div className={styles.emptyState}>
            <h2>No articles published yet.</h2>
            <p>
              New Varnito blog posts will appear here once they are approved and published in
              HeyCatch.
            </p>
          </div>
        ) : (
          <div className={styles.grid}>
            {articles.map((article) => {
              const publishedDate = article.publishedAt
                ? new Date(article.publishedAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })
                : "Recently published";

              return (
                <Link key={article.slug} href={`/blog/${article.slug}`} className={styles.card}>
                  {article.coverImageUrl ? (
                    <img
                      src={article.coverImageUrl}
                      alt={article.title}
                      className={styles.coverImage}
                    />
                  ) : null}
                  <div className={styles.cardBody}>
                    <p className={styles.meta}>{publishedDate}</p>
                    <h2>{article.title}</h2>
                    <p className={styles.excerpt}>
                      {article.excerpt || "Read the full article to learn more."}
                    </p>
                    <span className={styles.readMore}>Read article →</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <footer className={styles.footerNote}>
        <p>Need a custom growth system for your service business? {config.legalContactEmail}</p>
      </footer>
    </main>
  );
}
