import type { Metadata } from "next";
import Link from "next/link";

import { LEGAL_CONTACT_EMAIL, LEGAL_DOC_VERSION, LEGAL_ENTITY_NAME, LEGAL_REPRESENTATIVE, SITE_DOMAIN, SITE_NAME } from "@/shared/config/site";
import { getRequestMarket } from "@/shared/i18n/request";
import LegalFooter from "@/shared/ui/LegalFooter";

export const generateMetadata = async (): Promise<Metadata> => {
  const { market, config } = await getRequestMarket();
  const isUs = market === "us";

  return {
    title: isUs ? "Imprint and Provider Details" : "Impressum und Anbieterinformationen",
    description: isUs
      ? "Provider information and official contact details for Varnito, including the legal entity and responsible representative."
      : "Anbieterkennzeichnung, verantwortliche Vertretung und zentrale Kontaktinformationen für Varnito.",
    alternates: { canonical: `${config.siteUrl}/impressum` },
    robots: { index: true, follow: true },
    openGraph: {
      type: "website",
      title: isUs ? "Varnito Imprint" : "Varnito Impressum",
      description: isUs
        ? "Provider information and official contact details for Varnito, including the legal entity and responsible representative."
        : "Anbieterkennzeichnung, verantwortliche Vertretung und zentrale Kontaktinformationen für Varnito.",
      url: `${config.siteUrl}/impressum`,
      images: [{ url: `${config.siteUrl}/varnito-gold-emblem.png`, alt: "Varnito" }],
    },
  };
};

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section style={{ display: "grid", gap: 8 }}>
    <h2 style={{ margin: 0, fontSize: 20 }}>{title}</h2>
    <div style={{ color: "var(--muted)", lineHeight: 1.7 }}>{children}</div>
  </section>
);

export default async function ImpressumPage() {
  const { market } = await getRequestMarket();
  const isUs = market === "us";

  return (
    <main style={{ maxWidth: 840, margin: "0 auto", padding: "40px 20px", display: "grid", gap: 24 }}>
      <header style={{ display: "grid", gap: 8 }}>
        <Link href="/" style={{ display: "inline-flex", alignSelf: "start", border: "1px solid var(--border)", borderRadius: 999, padding: "8px 14px", color: "var(--text)", textDecoration: "none", fontWeight: 700 }}>
          {isUs ? "Back to home" : "Zur Startseite"}
        </Link>
        <p style={{ margin: 0, textTransform: "uppercase", letterSpacing: "0.08em", fontSize: 12, color: "var(--gold)", fontWeight: 700 }}>
          {isUs ? "Legal" : "Rechtliches"}
        </p>
        <h1 style={{ margin: 0, fontSize: 40, lineHeight: 1.05 }}>{isUs ? "Imprint" : "Impressum"}</h1>
        <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.7 }}>
          {isUs
            ? "Provider identification and contact details for the current Varnito offering."
            : "Anbieterkennzeichnung und Kontaktangaben für das aktuelle Varnito-Angebot."}
        </p>
      </header>

      <Section title={isUs ? "Provider" : "Anbieter"}>
        <p style={{ margin: 0 }}>{LEGAL_ENTITY_NAME}</p>
        <p style={{ margin: 0 }}>{isUs ? "Represented by: " : "Vertreten durch: "}{LEGAL_REPRESENTATIVE}</p>
        <p style={{ margin: 0 }}>{isUs ? "Email: " : "E-Mail: "}<a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a></p>
        <p style={{ margin: 0 }}>{isUs ? "Website: " : "Website: "}{SITE_NAME} on {SITE_DOMAIN}</p>
      </Section>

      <Section title={isUs ? "Additional information" : "Ergänzende Angaben"}>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          <li>{isUs ? "Contact is handled centrally through the email address provided." : "Kontaktaufnahme erfolgt zentral über die angegebene E-Mail-Adresse."}</li>
          <li>{isUs ? "Registration and tax information will be added where required by law for the respective company." : "Register- oder Steuerangaben werden ergänzt, soweit sie für das jeweilige Unternehmen gesetzlich erforderlich sind."}</li>
        </ul>
      </Section>

      <Section title={`${isUs ? "Review note" : "Prüfhinweis"} ${LEGAL_DOC_VERSION}`}>
        <p style={{ margin: 0 }}>
          {isUs
            ? "If the company status or mandatory legal disclosure changes, the imprint must be updated immediately."
            : "Bei Änderungen des Unternehmensstatus oder der gesetzlichen Pflichtangaben ist das Impressum unverzüglich zu aktualisieren."}
        </p>
      </Section>

      <LegalFooter />
    </main>
  );
}
