import type { Metadata } from "next";
import Link from "next/link";

import { LEGAL_DOC_VERSION } from "@/shared/config/site";
import { getRequestMarket } from "@/shared/i18n/request";
import LegalFooter from "@/shared/ui/LegalFooter";

export const generateMetadata = async (): Promise<Metadata> => {
  const { market, config } = await getRequestMarket();
  const isUs = market === "us";

  return {
    title: isUs ? "Terms of Service and Subscription Terms" : "AGB und Vertragliche Leistungsbedingungen",
    description: isUs
      ? "Terms of service for the current Varnito business offering, including scope, subscription terms, service delivery, and cancellation."
      : "Allgemeine Geschäftsbedingungen für das aktuelle Varnito-Angebot mit Leistungsumfang, Laufzeit, Abrechnung und Kündigung.",
    alternates: { canonical: `${config.siteUrl}/agb` },
    robots: { index: true, follow: true },
    openGraph: {
      type: "website",
      title: isUs ? "Varnito Terms of Service" : "Varnito Allgemeine Geschäftsbedingungen",
      description: isUs
        ? "Terms of service for the current Varnito business offering, including scope, subscription terms, service delivery, and cancellation."
        : "Allgemeine Geschäftsbedingungen für das aktuelle Varnito-Angebot mit Leistungsumfang, Laufzeit, Abrechnung und Kündigung.",
      url: `${config.siteUrl}/agb`,
      images: [{ url: `${config.siteUrl}/varnito-gold-emblem.png`, alt: "Varnito" }],
    },
  };
};

export default async function AgbPage() {
  const { market } = await getRequestMarket();
  const isUs = market === "us";

  return (
    <main style={{ maxWidth: 840, margin: "0 auto", padding: "40px 20px", display: "grid", gap: 24 }}>
      <header style={{ display: "grid", gap: 8 }}>
        <Link href="/" style={{ display: "inline-flex", alignSelf: "start", border: "1px solid var(--border)", borderRadius: 999, padding: "8px 14px", color: "var(--text)", textDecoration: "none", fontWeight: 700 }}>
          {isUs ? "Back to home" : "Zur Startseite"}
        </Link>
        <p style={{ margin: 0, textTransform: "uppercase", letterSpacing: "0.08em", fontSize: 12, color: "var(--gold)", fontWeight: 700 }}>{isUs ? "Legal" : "Rechtliches"}</p>
        <h1 style={{ margin: 0, fontSize: 40, lineHeight: 1.05 }}>{isUs ? "Terms of Service" : "Allgemeine Geschäftsbedingungen"}</h1>
        <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.7 }}>
          {isUs
            ? "These terms describe the current Varnito B2B offering based on the implemented product and billing flows."
            : "Diese AGB beschreiben das aktuelle B2B-Angebot von Varnito auf Basis der technisch umgesetzten Produkt- und Billing-Flows."}
        </p>
      </header>

      <section style={{ display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{isUs ? "Scope" : "Geltungsbereich"}</h2>
        <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.7 }}>
          {isUs
            ? "Varnito is intended exclusively for businesses within the meaning of the applicable U.S. commercial framework and comparable commercial users in other jurisdictions. Consumer offers are not part of the current product."
            : "Varnito richtet sich ausschließlich an Unternehmer im Sinne von § 14 BGB sowie an vergleichbare gewerbliche Nutzer in anderen Rechtsordnungen. Verbraucherangebote sind nicht Bestandteil des aktuellen Produkts."}
        </p>
      </section>

      <section style={{ display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{isUs ? "Price and tax information" : "Preis- und Steuerhinweise"}</h2>
        <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.7 }}>
          {isUs
            ? "U.S.: Applicable taxes are calculated during checkout where required."
            : "Deutschland: Alle Preise verstehen sich zzgl. der jeweils geltenden gesetzlichen Umsatzsteuer."}
        </p>
        <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.7 }}>
          {isUs
            ? "For all other jurisdictions, pricing and tax treatment follow the applicable local legal requirements."
            : "USA: Applicable taxes are calculated during checkout where required."}
        </p>
      </section>

      <section style={{ display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{isUs ? "Services and term" : "Leistung und Laufzeit"}</h2>
        <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7, color: "var(--muted)" }}>
          <li>{isUs ? "Varnito is provided as cloud-based software for lead capture and team processing." : "Varnito wird als cloudbasierte Software zur Lead-Erfassung und Team-Bearbeitung bereitgestellt."}</li>
          <li>{isUs ? "New companies receive a 30-day free trial without requiring a payment method. The trial does not convert into a paid subscription automatically; any paid upgrade remains voluntary." : "Neue Firmen erhalten eine 30-tägige kostenlose Testphase ohne Hinterlegung von Zahlungsdaten. Die Testphase wandelt sich nicht automatisch in ein kostenpflichtiges Abonnement um; ein kostenpflichtiges Upgrade bleibt freiwillig."}</li>
          <li>{isUs ? "After the trial period ends, the selected subscription continues on a monthly basis until terminated in due time." : "Nach Ablauf der Testphase läuft das gewählte Abonnement monatlich weiter, bis es fristgerecht beendet wird."}</li>
          <li>{isUs ? "Cancellations take effect at the end of the current billing period; already paid periods are not prorated unless mandatory legal rules require otherwise." : "Kündigungen wirken zum Ende der laufenden Abrechnungsperiode; bereits bezahlte Zeiträume werden nicht anteilig erstattet, sofern keine zwingenden gesetzlichen Gründe entgegenstehen."}</li>
        </ul>
      </section>

      {market === "us" ? (
        <section style={{ display: "grid", gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 20 }}>US tax notice</h2>
          <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.7 }}>
            Applicable taxes are calculated during checkout where required.
          </p>
        </section>
      ) : null}

      <section style={{ display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{`${isUs ? "Review note" : "Prüfhinweis"} ${LEGAL_DOC_VERSION}`}</h2>
        <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.7 }}>
          {isUs
            ? "Changes to product scope, billing, or target group must be reflected in these terms and the remaining legal texts."
            : "Änderungen an Produktumfang, Abrechnung oder Zielgruppe müssen in diesen AGB sowie den übrigen Rechtstexten nachgeführt werden."}
        </p>
      </section>

      <LegalFooter />
    </main>
  );
}
