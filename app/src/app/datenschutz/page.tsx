import type { Metadata } from "next";
import Link from "next/link";

import { getRequestMarket } from "@/shared/i18n/request";
import LegalFooter from "@/shared/ui/LegalFooter";

export const generateMetadata = async (): Promise<Metadata> => {
  const { market, config } = await getRequestMarket();
  const isUs = market === "us";

  return {
    title: isUs ? "Privacy Policy and Data Processing" : "Datenschutzerklärung und Datenverarbeitung",
    description: isUs
      ? "Privacy information about the Varnito website, iOS app, data processing purposes, service providers, and retention practices."
      : "Datenschutzhinweise zu Website und iOS-App, eingesetzten Diensten, Datenverarbeitung und Speicherdauer bei Varnito.",
    alternates: { canonical: `${config.siteUrl}/datenschutz` },
    robots: { index: true, follow: true },
    openGraph: {
      type: "website",
      title: isUs ? "Varnito Privacy Policy" : "Varnito Datenschutzerklärung",
      description: isUs
        ? "Privacy information about the Varnito website, iOS app, data processing purposes, service providers, and retention practices."
        : "Datenschutzhinweise zu Website und iOS-App, eingesetzten Diensten, Datenverarbeitung und Speicherdauer bei Varnito.",
      url: `${config.siteUrl}/datenschutz`,
      images: [{ url: `${config.siteUrl}/varnito-gold-emblem.png`, alt: "Varnito" }],
    },
  };
};

const listStyle = { margin: 0, paddingLeft: 18, lineHeight: 1.7, color: "var(--muted)" } as const;

export default async function DatenschutzPage() {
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
        <h1 style={{ margin: 0, fontSize: 40, lineHeight: 1.05 }}>{isUs ? "Privacy Policy" : "Datenschutzerklärung"}</h1>
        <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.7 }}>
          {isUs
            ? "This page describes the current technical processing used in Varnito, including the website and the iOS app."
            : "Diese Seite beschreibt die in Varnito aktuell genutzten technischen Verarbeitungen, einschließlich der Website und der iOS-App."}
        </p>
      </header>

      <section style={{ display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{isUs ? "Services in use" : "Eingesetzte Dienste"}</h2>
        <ul style={listStyle}>
          <li>{isUs ? "Supabase for authentication, session handling, database storage, and server-side processing of Varnito data." : "Supabase für Authentifizierung, Sitzungsverwaltung, Datenspeicherung und serverseitige Verarbeitung von Varnito-Daten."}</li>
          <li>{isUs ? "Stripe for billing, checkout, and subscription management." : "Stripe für Billing, Checkout und Abonnementverwaltung."}</li>
          <li>{isUs ? "Brevo for transactional email delivery." : "Brevo für den Versand transaktionaler E-Mails."}</li>
          <li>{isUs ? "PostHog for product analytics and conversion analysis. HeyCatch, Inc. (USA) for website and marketing analytics, including traffic attribution, page visits, interactions and browser identifiers, subject to analytics consent." : "PostHog für Produkt-Analytics und Konversionsanalyse, sofern eine Analytics-Einwilligung vorliegt."}</li>
          <li>{isUs ? "Self-hosted VPS environment with Docker containers for the website and deployment infrastructure." : "Selbst gehostete VPS-Umgebung mit Docker-Containern für die Website und die Bereitstellungsinfrastruktur."}</li>
          <li>{isUs ? "Expo / Apple Push Notification Service (APNs) for mobile push notifications in the iOS app." : "Expo / Apple Push Notification Service (APNs) für Mobile-Push-Benachrichtigungen in der iOS-App."}</li>
        </ul>
      </section>

      <section style={{ display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{isUs ? "Website and application data processing" : "Webseiten- und App-Datenverarbeitung"}</h2>
        <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.7 }}>
          {isUs
            ? "The project currently uses Supabase as the primary data platform. User accounts, company assignment, subscription status, lead data, team data, notification metadata, and app session data are processed in Supabase according to the active authorization and company context. The data serves the purpose of authentication, user authorization, company access, billing checks, lead handling, and operational communication. The system also stores a normalized company-domain registry for the purpose of preventing duplicate free-trial reservations for the same company domain across markets, while keeping paid subscription flows separate from that check."
            : "Das Projekt nutzt aktuell Supabase als primäre Datenplattform. Benutzerkonten, Firmenzuordnung, Abonnementstatus, Lead-Daten, Team-Daten, Benachrichtigungs-Metadaten und App-Sitzungsdaten werden in Supabase je nach aktivem Autorisations- und Firmenkontext verarbeitet. Diese Daten dienen der Authentifizierung, Benutzerautorisierung, Firmenfreigabe, Billing-Prüfung, Lead-Verarbeitung und operativen Kommunikation. Zusätzlich wird eine normalisierte Firmen-Domain-Registry gespeichert, um doppelte kostenlose Testphasen für dieselbe Unternehmensdomain über Marktgrenzen hinweg zu verhindern, ohne den kostenpflichtigen Abo-Abschluss zu beeinträchtigen."}
        </p>
      </section>

      <section style={{ display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{isUs ? "iOS app data processing" : "Datenverarbeitung der iOS-App"}</h2>
        <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.7 }}>
          {isUs
            ? "The Varnito iOS app uses Supabase Auth for sign-in, session creation, password reset, and user authentication. In the mobile app, the current session is stored securely on the device with Expo SecureStore. The application also processes identifiers such as the authenticated Supabase user ID, company ID, account role, access state, and the configured push token."
            : "Die Varnito-iOS-App nutzt Supabase Auth für Anmeldung, Sitzungsbildung, Passwort-Wiederherstellung und Benutzerauthentifizierung. In der mobilen App wird die aktuelle Sitzung sicher auf dem Gerät mit Expo SecureStore gespeichert. Die App verarbeitet außerdem Kennungen wie die authentifizierte Supabase-Benutzer-ID, Firmen-ID, Rollenstatus, Zugriffsstatus und den registrierten Push-Token."}
        </p>
        <ul style={listStyle}>
          <li>{isUs ? "Authentication: email/password login, account session, password reset, and secure local storage of the access token." : "Authentifizierung: E-Mail-/Passwort-Anmeldung, Kontositzung, Passwort-Wiederherstellung und sichere lokale Speicherung des Zugriffstokens."}</li>
          <li>{isUs ? "Company and access status: user-company relationship, owner vs. member assignment, billing/access checks for company data, and company-scoped dashboard access." : "Firmen- und Zugriffsstatus: Benutzer-Firmen-Zuordnung, Eigentümer- vs. Mitgliedschaft, Billing-/Zugriffsprüfung für Firmendaten und firmenspezifischer Dashboard-Zugriff."}</li>
          <li>{isUs ? "Push notifications: Expo Notifications and Apple APNs process a device push token and device metadata required to deliver app notifications to the authenticated user." : "Push-Benachrichtigungen: Expo Notifications und Apple APNs verarbeiten einen Geräte-Push-Token und Geräteinformationen, die für die Zustellung von App-Benachrichtigungen an den authentifizierten Benutzer erforderlich sind."}</li>
          <li>{isUs ? "Technical logging: request and error data is logged for operational diagnosis and to maintain the security and availability of the service." : "Technische Protokollierung: Anfrage- und Fehlerdaten werden zur operativen Fehlersuche und zur Sicherstellung von Sicherheit und Verfügbarkeit des Dienstes protokolliert."}</li>
        </ul>
      </section>

      <section style={{ display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{isUs ? "Data categories and purposes" : "Datenkategorien und Zwecke"}</h2>
        <ul style={listStyle}>
          <li>{isUs ? "Account identifiers and authentication data, used for sign-in, session continuity, password reset, and security checks." : "Kontodaten und Authentifizierungsdaten für Anmeldung, Sitzungsfortsetzung, Passwort-Wiederherstellung und Sicherheitsprüfungen."}</li>
          <li>{isUs ? "Company and tenant data, used to determine the authorized company context and show only company-related dashboard content." : "Firmen- und Mandantendaten zur Bestimmung des autorisierten Firmenkontexts und zur Anzeige nur firmenbezogener Inhalte."}</li>
          <li>{isUs ? "Subscription and billing state, used to verify whether a company has an active trial or a valid subscription before allowing app access." : "Abonnement- und Billing-Status zur Prüfung, ob eine Firma über eine aktive Testphase oder ein gültiges Abonnement für den App-Zugriff verfügt."}</li>
          <li>{isUs ? "Lead and team data, used for lead processing, operational follow-up, and team management within the authorized company." : "Lead- und Teamdaten zur Bearbeitung von Leads, operativen Nachverfolgung und Teamverwaltung im autorisierten Unternehmen."}</li>
          <li>{isUs ? "Push token and device information, used to send app notifications and manage the current registration state securely." : "Push-Token und Geräteinformationen für den Versand von App-Benachrichtigungen und die sichere Verwaltung des aktuellen Registrierungsstatus."}</li>
          <li>{isUs ? "Technical logs, used to diagnose faults, protect the service, and maintain system reliability." : "Technische Protokolle zur Fehlersuche, zum Schutz des Dienstes und zur Gewährleistung der Systemstabilität."}</li>
        </ul>
      </section>

      <section style={{ display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{isUs ? "Retention and recipients" : "Speicherdauer und Empfänger"}</h2>
        <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.7 }}>
          {isUs
            ? "The repository shows that authentication, company, subscription, and operational data are stored in Supabase and used while the account or company relationship remains active. Push tokens are stored for the purpose of delivering app notifications and are deactivated when the user signs out or the device no longer has valid app access. Data is shared only with the specific service providers required for the functionality in question, such as Supabase, Stripe, Brevo, Apple APNs, and the hosting provider."
            : "Der Code zeigt, dass Authentifizierungs-, Firmen-, Abonnement- und Betriebsdaten in Supabase gespeichert werden und so lange verwendet werden, wie das Konto oder die Firmenbeziehung aktiv ist. Push-Tokens werden für den Versand von App-Benachrichtigungen gespeichert und deaktiviert, wenn sich der Nutzer abmeldet oder der Zugriff nicht mehr gültig ist. Daten werden nur an die für die jeweilige Funktion notwendigen Dienstleister weitergegeben, insbesondere Supabase, Stripe, Brevo, Apple APNs und den Hosting-Anbieter."}
        </p>
      </section>

      <section style={{ display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{isUs ? "Cookies and tracking" : "Cookies und Tracking"}</h2>
        <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.7 }}>
          {isUs
            ? "The current codebase does not show a third-party advertising tracking layer or cross-app marketing trackers. Operational data is kept minimal and is used only for account access, product usage, and service reliability. With analytics consent, PostHog measures product usage and conversions. On varnito.com, HeyCatch additionally provides website and marketing analytics. HeyCatch acts as a data processor under its Data Processing Addendum. Data may be processed in the United States. Consent can be withdrawn at any time. Further information: https://heycatch.ai/privacy and https://heycatch.ai/dpa. No analytics events are sent when consent is rejected or withdrawn."
            : "Im aktuellen Codebestand sind keine Drittanbieter-Tracking- oder Werbe-Tracker erkennbar. Betriebsdaten werden bewusst minimal gehalten und ausschließlich für Kontozugriff, Produktnutzung und Service-Stabilität verwendet. Wenn eine Analytics-Einwilligung vorliegt, kann PostHog zur Messung von Produktnutzung, Aktivierung und Conversion-Ereignissen eingesetzt werden. Bei Ablehnung oder Widerruf der Einwilligung werden keine weiteren Analytics-Ereignisse übertragen."}
        </p>
      </section>

      <section style={{ display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{isUs ? "Your rights" : "Ihre Rechte"}</h2>
        <ul style={listStyle}>
          <li>{isUs ? "Request information about stored personal data." : "Auskunft über gespeicherte personenbezogene Daten verlangen."}</li>
          <li>{isUs ? "Request correction of inaccurate data." : "Berichtigung unrichtiger Daten verlangen."}</li>
          <li>{isUs ? "Request deletion or limited processing where legally required." : "Löschung oder eingeschränkte Verarbeitung verlangen, soweit dies rechtlich möglich ist."}</li>
          <li>{isUs ? "Object to processing where applicable law provides a basis for doing so." : "Widerspruch gegen Verarbeitungen einlegen, soweit ein entsprechendes gesetzliches Recht besteht."}</li>
        </ul>
      </section>

      <section style={{ display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>{isUs ? "Open points" : "Offene Punkte"}</h2>
        <p style={{ margin: 0, color: "var(--muted)", lineHeight: 1.7 }}>
          {isUs
            ? "This repository confirms the hosting provider and the main operational processors used by the app. Some exact retention periods for server logs and operational infrastructure details are not specified in the codebase in the same granularity, so they should be confirmed in the final external hosting or operational documentation if a fully contractual statement is required."
            : "Der Repository-Code bestätigt den Hosting-Anbieter und die wesentlichen operativen Dienstleister der App. Einige genaue Aufbewahrungsfristen für Server-Logs und infrastrukturelle Betriebsdetails sind im Code nicht in derselben Granularität spezifiziert; sie sollten in der finalen externen Hosting- oder Betriebsdokumentation bestätigt werden, falls eine vollständige vertragliche Aussage erforderlich ist."}
        </p>
      </section>

      <LegalFooter />
    </main>
  );
}
