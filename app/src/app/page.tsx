import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";

import LegalFooter from "@/shared/ui/LegalFooter";
import { SITE_NAME } from "@/shared/config/site";
import {
  appendGrowthSourceToHref,
  resolveGrowthSourceFromRequest,
  trackGrowthEvent,
} from "@/features/analytics/growth";
import { isCurrentRequestInternalAnalyticsExcluded } from "@/features/analytics/internal-traffic";
import { getMarketCopy } from "@/shared/i18n/copy";
import { getRequestMarket } from "@/shared/i18n/request";
import VarnitoLogo from "@/shared/ui/VarnitoLogo";

import styles from "./page.module.css";

export const generateMetadata = async (): Promise<Metadata> => {
  const { config } = await getRequestMarket();
  const copy = getMarketCopy(config.code);

  return {
    title: config.code === "us" ? copy.landing.heroTitle : copy.landing.metadataTitle,
    description: copy.landing.siteDescription,
    alternates: {
      canonical: config.siteUrl,
    },
    openGraph: {
      type: "website",
      title: config.code === "us" ? copy.landing.heroTitle : SITE_NAME,
      description: copy.landing.siteDescription,
      url: config.siteUrl,
      ...(config.code === "us" ? { images: ["/varnito-gold-emblem.png"] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: config.code === "us" ? copy.landing.heroTitle : SITE_NAME,
      description: copy.landing.siteDescription,
      ...(config.code === "us" ? { images: ["/varnito-gold-emblem.png"] } : {}),
    },
  };
};

export default async function Home({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { market, config } = await getRequestMarket();
  const copy = getMarketCopy(config.code).landing;
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const headerStore = await headers();
  const referrer = headerStore.get("referer");
  const userAgent = headerStore.get("user-agent");
  const source = await resolveGrowthSourceFromRequest({ searchParams: resolvedSearchParams, referrer });
  const registrationHref = appendGrowthSourceToHref("/registrierung", source);
  const demoHref = appendGrowthSourceToHref("/demo", source);
  const loginHref = appendGrowthSourceToHref("/login", source);
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    offers: {
      "@type": "Offer",
      price: market === "us" ? "399" : "299",
      priceCurrency: market === "us" ? "USD" : "EUR",
    },
    description: copy.siteDescription,
    url: config.siteUrl,
  };

  const isExcluded = await isCurrentRequestInternalAnalyticsExcluded();

  if (!isExcluded) {
    await trackGrowthEvent({
      eventName: "visitor",
      market,
      isAuthenticated: false,
      source,
      searchParams: resolvedSearchParams,
      referrer,
      userAgent,
    });
  }

  return (
    <main className={styles.page} id="top">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <header className={styles.topBar}>
        <VarnitoLogo subtitle={market === "us" ? "Lead Operating System" : "Lead-Betriebssystem"} />
        <div className={styles.topActions}>
          {market === "us" ? (
            <Link className={styles.secondaryButton} href="/blog">
              Blog
            </Link>
          ) : null}
          <Link className={styles.secondaryButton} href="/partner">
            {market === "us" ? "Become a partner" : "Partner werden"}
          </Link>
          <Link className={styles.secondaryButton} href={demoHref}>
            {market === "us" ? "View demo" : "Demo ansehen"}
          </Link>
          <Link className={styles.secondaryButton} href={loginHref}>
            {market === "us" ? "Sign in" : "Anmelden"}
          </Link>
          <Link className={styles.primaryButton} href={registrationHref}>
            {copy.primaryCta}
          </Link>
        </div>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <div className={styles.heroBrand}>
            <VarnitoLogo />
          </div>
          <p className={styles.heroKicker}>{copy.kicker}</p>
          <p className={styles.productAttribution}>
            {market === "us" ? "A product by Hodzic Digital Services" : "Ein Produkt von Hodzic Digital Services"}
          </p>
          <h1>{copy.heroTitle}</h1>
          <p className={styles.lead}>
            {copy.heroLead}
          </p>

          <div className={styles.actions}>
            <Link className={styles.primaryButton} href={registrationHref}>
              {copy.primaryCta}
            </Link>
            <Link className={styles.secondaryButton} href={demoHref}>
              {copy.secondaryCta}
            </Link>
          </div>

          <p className={styles.trustLine}>{copy.supporting}</p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="missed-lead-title">
        <div className={styles.sectionHeading}>
          <p className={styles.sectionEyebrow}>{copy.problemEyebrow}</p>
          <h2 id="missed-lead-title">{copy.problemTitle}</h2>
        </div>

        <div className={styles.proseBlock}>
          {copy.problemItems.map((item) => (
            <p key={item}>{item}</p>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="industry-title">
        <div className={styles.sectionHeading}>
          <p className={styles.sectionEyebrow}>{market === "us" ? "Industries" : "Branchen"}</p>
          <h2 id="industry-title">{market === "us" ? "Built for businesses like yours." : "Entwickelt für Betriebe wie Ihren."}</h2>
        </div>

        <div className={styles.industryGrid}>
          {[
            { label: market === "us" ? "Contractors" : "Handwerksbetriebe", icon: "🧱" },
            { label: market === "us" ? "Plumbing & HVAC" : "Sanitär- und Heizungsbetriebe", icon: "🔧" },
            { label: market === "us" ? "Electricians" : "Elektriker", icon: "⚡" },
            { label: market === "us" ? "Roofing" : "Dachdecker", icon: "🏠" },
            { label: market === "us" ? "Painting" : "Malerbetriebe", icon: "🎨" },
            { label: market === "us" ? "Landscaping" : "Garten- und Landschaftsbau", icon: "🌿" },
            { label: market === "us" ? "Auto repair" : "KFZ-Werkstätten", icon: "🚗" },
            { label: market === "us" ? "Barbershops" : "Friseure und Barbershops", icon: "✂️" },
            { label: market === "us" ? "Beauty salons" : "Kosmetikstudios", icon: "💇‍♀️" },
            { label: market === "us" ? "Tattoo studios" : "Tattoo-Studios", icon: "✒️" },
            { label: market === "us" ? "Construction & renovation" : "Bau- und Renovierungsbetriebe", icon: "🏗️" },
            { label: market === "us" ? "Cleaning businesses" : "Reinigungsunternehmen", icon: "🧽" },
            { label: market === "us" ? "Local service businesses" : "Weitere lokale Dienstleistungsbetriebe", icon: "⭐" },
          ].map((industry) => (
            <div key={industry.label} className={styles.industryItem}>
              <span className={styles.industryIcon} aria-hidden="true">{industry.icon}</span>
              <span>{industry.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="keep-tools-title">
        <div className={styles.sectionHeading}>
          <p className={styles.sectionEyebrow}>{copy.solutionEyebrow}</p>
          <h2 id="keep-tools-title">{copy.solutionTitle}</h2>
        </div>

        <div className={styles.featureGrid}>
          {copy.solutionSteps.map((step) => (
            <article key={step.title} className={styles.featureCard}>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </article>
          ))}
        </div>

        <p className={styles.sectionLead}>{market === "us" ? "Varnito keeps the complexity where it belongs: outside your daily customer workflow." : "Varnito hält die Komplexität dort, wo sie hingehört: außerhalb des täglichen Kundenflusses."}</p>
      </section>

      <section className={styles.section} aria-labelledby="real-life-title">
        <div className={styles.sectionHeading}>
          <p className={styles.sectionEyebrow}>{copy.viewsEyebrow}</p>
          <h2 id="real-life-title">{copy.viewsTitle}</h2>
        </div>

        <div className={styles.realityGrid}>
          {copy.views.map((view) => (
            <div key={view.title} className={styles.realityCard}>
              <strong>{view.title}</strong>
              <span>{view.text}</span>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="simple-title">
        <div className={styles.sectionHeading}>
          <p className={styles.sectionEyebrow}>{copy.benefitsEyebrow}</p>
          <h2 id="simple-title">{copy.benefitsTitle}</h2>
        </div>

        <div className={styles.stepsGrid}>
          {copy.benefits.map((benefit, index) => (
            <article key={benefit} className={styles.stepCard}>
              <span className={styles.stepNumber}>{String(index + 1).padStart(2, "0")}</span>
              <h3>{benefit}</h3>
            </article>
          ))}
        </div>
      </section>

      <section className={`${styles.section} ${styles.trialSection}`} aria-labelledby="trial-title">
        <div className={styles.sectionHeading}>
          <p className={styles.sectionEyebrow}>{market === "us" ? "Try it in your real business" : "Im eigenen Betrieb testen"}</p>
          <h2 id="trial-title">{market === "us" ? "30 days to see whether Varnito earns a place in your workflow." : "30 Tage Zeit, um zu sehen, ob Varnito Ihnen im Alltag wirklich hilft."}</h2>
        </div>

        <p className={styles.supportingText}>
          {market === "us"
            ? "Use Varnito with real inquiries, see how your team works with it, and decide whether it belongs in your day-to-day process."
            : "Nutzen Sie Varnito mit echten Anfragen, sehen Sie, wie Ihr Team damit arbeitet, und entscheiden Sie dann, ob es in Ihren Alltag passt."}
        </p>

        <p className={styles.trialSupport}>
          {market === "us" ? "No credit card required. No setup fees. No automatic charge after the trial." : "Keine Kreditkarte erforderlich. Keine Einrichtungskosten. Keine automatische Abbuchung nach der Testphase."}
        </p>

        <div className={styles.actions}>
          <Link className={styles.primaryButton} href={registrationHref}>
            {market === "us" ? "Start my 30-day free trial" : "30 Tage kostenlos testen"}
          </Link>
        </div>
      </section>

      <section className={`${styles.section} ${styles.pricingSection}`} aria-labelledby="pricing-title">
        <div className={styles.sectionHeading}>
          <p className={styles.sectionEyebrow}>{copy.pricingEyebrow}</p>
          <h2 id="pricing-title">{copy.pricingTitle}</h2>
        </div>

        <p className={styles.pricingFrame}>{copy.pricingCopy}</p>

        <article className={styles.pricingCard}>
          <div className={styles.priceWrap}>
            <p className={styles.pricingLabel}>{copy.pricingLabel}</p>
            <div className={styles.priceStack}>
              <strong className={styles.price}>{copy.pricingValue}</strong>
              <span className={styles.pricePeriod}>{market === "us" ? "per month" : "pro Monat"}</span>
            </div>
            <div className={styles.pricingDetails}>
              <p>{copy.pricingTaxNote}</p>
              <p>{market === "us" ? "No hidden fees." : "Keine versteckten Gebühren."}</p>
            </div>
          </div>
        </article>
      </section>

      <section className={styles.ctaBand} aria-label={market === "us" ? "Start your 30-day free trial" : "30 Tage kostenlos testen"}>
        <div className={styles.ctaContent}>
          <p className={styles.sectionEyebrow}>{market === "us" ? "Try it in your real business" : "Im eigenen Betrieb testen"}</p>
          <h2>{market === "us" ? "How many leads do you want to leave to chance?" : "Wie viele Anfragen möchten Sie dem Zufall überlassen?"}</h2>
          <p className={styles.supportingText}>
            {market === "us"
              ? "Try Varnito with your real workflow for 30 days and make the decision based on your own results."
              : "Testen Sie Varnito 30 Tage im echten Arbeitsalltag und entscheiden Sie anschließend anhand Ihrer eigenen Erfahrung."}
          </p>
          <div className={styles.actions}>
            <Link className={styles.primaryButton} href={registrationHref}>
              {market === "us" ? "Try Varnito free for 30 days" : "Varnito 30 Tage kostenlos testen"}
            </Link>
          </div>
        </div>
      </section>

      <LegalFooter />
    </main>
  );
}