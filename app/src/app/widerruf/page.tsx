import type { Metadata } from "next";
import Link from "next/link";

import { getRequestMarket } from "@/shared/i18n/request";
import LegalFooter from "@/shared/ui/LegalFooter";

export const generateMetadata = async (): Promise<Metadata> => {
  const { market, config } = await getRequestMarket();
  const isUs = market === "us";

  return {
    title: isUs ? "Cancellation Policy and Trial Terms" : "Widerrufsrecht und Kündigungsinformationen",
    description: isUs
      ? "Cancellation information for the current Varnito B2B offering, its free trial, and separate voluntary subscription process."
      : "Informationen zum Widerrufsrecht für das aktuelle Varnito-B2B-Angebot, die kostenlose Testphase und freiwillige Abonnements.",
    alternates: { canonical: `${config.siteUrl}/widerruf` },
    robots: { index: true, follow: true },
    openGraph: {
      type: "website",
      title: isUs ? "Varnito Cancellation Policy" : "Varnito Widerrufsrecht",
      description: isUs
        ? "Cancellation information for the current Varnito B2B offering, its free trial, and separate voluntary subscription process."
        : "Informationen zum Widerrufsrecht für das aktuelle Varnito-B2B-Angebot, die kostenlose Testphase und freiwillige Abonnements.",
      url: `${config.siteUrl}/widerruf`,
      images: [{ url: `${config.siteUrl}/varnito-gold-emblem.png`, alt: "Varnito" }],
    },
  };
};

export default async function WiderrufPage() {
  const { market } = await getRequestMarket();
  const isUs = market === "us";

  return (
    <main style={{ maxWidth: 840, margin: "0 auto", padding: "40px 20px", display: "grid", gap: 24 }}>
      <header style={{ display: "grid", gap: 8 }}>
        <Link href="/" style={{ display: "inline-flex", alignSelf: "start", border: "1px solid var(--border)", borderRadius: 999, padding: "8px 14px", color: "var(--text)", textDecoration: "none", fontWeight: 700 }}>
          {isUs ? "Back to home" : "Zur Startseite"}
        </Link>
        <p style={{ margin: 0, textTransform: "uppercase", letterSpacing: "0.08em", fontSize: 12, color: "var(--gold)", fontWeight: 700 }}>{isUs ? "Legal" : "Rechtliches"}</p>
        <h1 style={{ margin: 0, fontSize: 40, lineHeight: 1.05 }}>{isUs ? "Cancellation Policy" : "Widerruf"}</h1>
        <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.7 }}>
          {isUs
            ? "Varnito currently operates exclusively for business customers. For this B2B offering, there is therefore no statutory cancellation right for consumer purchases."
            : "Varnito richtet sich im aktuellen Angebotsmodell ausschließlich an Unternehmen. Für dieses B2B-Angebot besteht daher kein gesetzliches Widerrufsrecht für Verbraucherbestellungen."}
        </p>
      </header>

      <section style={{ display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{isUs ? "Scope" : "Geltungsbereich"}</h2>
        <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.7 }}>
          {isUs
            ? "The current business model is directed only at companies. A free 30-day trial does not require payment details and does not automatically convert into a paid subscription. Any paid subscription remains voluntary and may be completed separately. If Varnito is offered to consumers in the future, the cancellation notice, model withdrawal form, and related processes must be added before this offering is launched."
            : "Das aktuelle Angebotsmodell richtet sich nur an Unternehmen. Eine kostenlose 30-Tage-Testphase erfordert keine Zahlungsdaten und wandelt sich nicht automatisch in ein kostenpflichtiges Abonnement um. Ein kostenpflichtiges Abonnement bleibt freiwillig und kann separat abgeschlossen werden. Sollte Varnito künftig gegenüber Verbrauchern angeboten werden, müssen Widerrufsbelehrung, Muster-Widerrufsformular und die zugehörigen Prozesse vor Freischaltung dieses Angebots ergänzt werden."}
        </p>
      </section>

      <LegalFooter />
    </main>
  );
}
