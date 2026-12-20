import type { Metadata } from "next";

import LegalFooter from "@/shared/ui/LegalFooter";
import { getMarketCopy } from "@/shared/i18n/copy";
import { getRequestMarket } from "@/shared/i18n/request";

export const generateMetadata = async (): Promise<Metadata> => {
  const { config, market } = await getRequestMarket();
  const copy = getMarketCopy(market).shared.contact;
  return {
    title: market === "us" ? "Contact Varnito for Support" : "Varnito-Support kontaktieren",
    description: copy.lead,
    alternates: { canonical: `${config.siteUrl}/kontakt` },
    robots: { index: true, follow: true },
    openGraph: {
      type: "website",
      title: `${copy.title} | Varnito`,
      description: copy.lead,
      url: `${config.siteUrl}/kontakt`,
      images: [{ url: `${config.siteUrl}/varnito-gold-emblem.png`, alt: "Varnito" }],
    },
  };
};

export default async function KontaktPage() {
  const { config, market } = await getRequestMarket();
  const copy = getMarketCopy(market).shared.contact;

  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "40px 20px", display: "grid", gap: 24 }}>
      <header style={{ display: "grid", gap: 8 }}>
        <p style={{ margin: 0, textTransform: "uppercase", letterSpacing: "0.08em", fontSize: 12, color: "var(--gold)", fontWeight: 700 }}>{copy.eyebrow}</p>
        <h1 style={{ margin: 0, fontSize: 40, lineHeight: 1.05 }}>{copy.title}</h1>
        <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.7 }}>
          {copy.lead}
        </p>
      </header>

      <section style={{ display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{copy.emailLabel}</h2>
        <a href={`mailto:${config.legalContactEmail}`} style={{ color: "var(--gold)", fontWeight: 700 }}>
          {config.legalContactEmail}
        </a>
      </section>

      <LegalFooter />
    </main>
  );
}