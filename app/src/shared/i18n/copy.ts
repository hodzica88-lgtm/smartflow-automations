import type { MarketCode } from "@/shared/i18n/market";

type LandingStep = {
  title: string;
  text: string;
};

type QAPair = {
  question: string;
  answer: string;
};

type LandingCopy = {
  metadataTitle: string;
  siteDescription: string;
  kicker: string;
  heroTitle: string;
  heroLead: string;
  primaryCta: string;
  secondaryCta: string;
  supporting: string;
  previewDashboardTitle: string;
  previewDashboardText: string;
  previewLeadsTitle: string;
  previewLeadsText: string;
  previewBillingTitle: string;
  previewBillingText: string;
  problemEyebrow: string;
  problemTitle: string;
  problemItems: string[];
  solutionEyebrow: string;
  solutionTitle: string;
  solutionSteps: LandingStep[];
  benefitsEyebrow: string;
  benefitsTitle: string;
  benefits: string[];
  functionsEyebrow: string;
  functionsTitle: string;
  functions: LandingStep[];
  viewsEyebrow: string;
  viewsTitle: string;
  views: LandingStep[];
  pricingEyebrow: string;
  pricingTitle: string;
  pricingLabel: string;
  pricingValue: string;
  pricingTaxNote: string;
  pricingCopy: string;
  pricingMeta: string[];
  faqEyebrow: string;
  faqTitle: string;
  faq: QAPair[];
  ctaEyebrow: string;
  ctaTitle: string;
  ctaText: string;
  ctaBackToTop: string;
};

type SharedCopy = {
  legalNavLabel: string;
  legalLinks: {
    imprint: string;
    privacy: string;
    terms: string;
    withdrawal: string;
    contact: string;
  };
  auth: {
    registrationEyebrow: string;
    registrationTitle: string;
    registrationLead: string;
    registrationPrice: string;
    registrationTaxNote: string;
    registrationLoginCta: string;
    registrationHomeCta: string;
    registrationEmail: string;
    registrationPassword: string;
    registrationPasswordHint: string;
    registrationConsentPrefix: string;
    registrationConsentMiddle: string;
    registrationConsentSuffix: string;
    registrationSubmit: string;
    registrationHaveAccount: string;
    registrationSent: string;
    loginEyebrow: string;
    loginTitle: string;
    loginLead: string;
    loginSubmit: string;
    loginForgotPassword: string;
    forgotEyebrow: string;
    forgotTitle: string;
    forgotLead: string;
    forgotSubmit: string;
    forgotBackToLogin: string;
    forgotSent: string;
    resetTitle: string;
    resetLead: string;
    resetPasswordLabel: string;
    resetConfirmLabel: string;
    resetSubmit: string;
    resetSuccess: string;
    onboardingEyebrow: string;
    onboardingTitle: string;
    onboardingLead: string;
    onboardingSubmit: string;
    onboardingTimeZones: Array<{ value: string; label: string }>;
    onboardingFields: {
      companyName: string;
      contactPerson: string;
      email: string;
      phone: string;
      website: string;
      timezone: string;
      industry: string;
      averageOrderValue: string;
      averageOrderValueHint: string;
      businessHours: string;
      industryPlaceholder: string;
      selectPlaceholder: string;
    };
    errors: {
      missingRequired: string;
      missingAverageOrderValue: string;
      invalidAverageOrderValue: string;
      invalidEmail: string;
      invalidTimezone: string;
      invalidIndustry: string;
      invalidWebsite: string;
      profilePreparationFailed: string;
      onboardingFailed: string;
      loginMissingCredentials: string;
      loginRateLimited: string;
      loginInvalidCredentials: string;
      loginProfilePreparationFailed: string;
      inactiveMember: string;
      forgotMissingEmail: string;
      forgotRateLimited: string;
      registerWeakPassword: string;
      registerConsentRequired: string;
      registerRateLimited: string;
      registerFailed: string;
      confirmationLinkInvalid: string;
      resetLinkInvalid: string;
      resetMismatch: string;
      resetSamePassword: string;
      resetRateLimited: string;
      resetFailed: string;
    };
  };
  team: {
    duplicateAccess: string;
    inviteFailed: string;
    inviteSent: string;
    inviteRateLimited: string;
    resendFailed: string;
    resendRateLimited: string;
    removeFailed: string;
    removeRateLimited: string;
    invalidMember: string;
    noInvitation: string;
    invalidEmail: string;
    invalidFullName: string;
    invalidPassword: string;
    passwordMismatch: string;
    invalidInvitation: string;
    accessRemoved: string;
    invitationResent: string;
    activationFailed: string;
  };
  settings: {
    requiredFields: string;
    invalidEmail: string;
    invalidNotificationEmail: string;
    invalidTimezone: string;
    invalidIndustry: string;
    settingsSaveFailed: string;
    settingsSaved: string;
    inquiryTypeExists: string;
    inquiryTypeAdded: string;
    inquiryTypeNotAdded: string;
  };
  inquiryShare: {
    title: string;
    linkLabel: string;
    linkDescription: string;
    copyLink: string;
    copied: string;
    copyFailed: string;
    embedLabel: string;
    embedDescription: string;
    copyEmbedCode: string;
    qrLabel: string;
    qrDescription: string;
    qrLoading: string;
    downloadQrCode: string;
    downloadFailed: string;
    qrAriaLabel: string;
    embedTitle: string;
  };
  contact: {
    eyebrow: string;
    title: string;
    lead: string;
    emailLabel: string;
  };
};

type MarketCopy = {
  siteDescription: string;
  shared: SharedCopy;
  landing: LandingCopy;
};

const COPY: Record<MarketCode, MarketCopy> = {
  de: {
    siteDescription:
      "Varnito sichert eingehende Anfragen, informiert den Betrieb und hält Bearbeitungen im Team klar nachvollziehbar.",
    shared: {
      legalNavLabel: "Rechtliches",
      legalLinks: {
        imprint: "Impressum",
        privacy: "Datenschutz",
        terms: "AGB",
        withdrawal: "Widerruf",
        contact: "Kontakt",
      },
      auth: {
        registrationEyebrow: "Varnito",
        registrationTitle: "Registrierung starten",
        registrationLead: "Erstellen Sie Ihr Konto und legen Sie Ihre Firma an. Die kostenlose Testphase beginnt automatisch nach erfolgreicher Einrichtung und benötigt keine Kreditkarte oder Zahlungsdaten.",
        registrationPrice: "299 € / Monat",
        registrationTaxNote: "zzgl. gesetzlicher Umsatzsteuer",
        registrationLoginCta: "Zum Login",
        registrationHomeCta: "Zur Startseite",
        registrationEmail: "E-Mail",
        registrationPassword: "Passwort",
        registrationPasswordHint: "Mindestens 10 Zeichen, mit Buchstaben und Zahlen.",
        registrationConsentPrefix: "Ich habe die",
        registrationConsentMiddle: "und die",
        registrationConsentSuffix: "gelesen und akzeptiere sie.",
        registrationSubmit: "Konto erstellen",
        registrationHaveAccount: "Bereits registriert?",
        registrationSent: "Falls diese E-Mail-Adresse noch nicht registriert ist, haben wir Ihnen eine Bestätigungs-E-Mail gesendet. Bitte öffnen Sie den Link darin, um Ihre Firma anzulegen. Falls Sie bereits ein Konto haben, melden Sie sich an oder setzen Sie Ihr Passwort zurück.",
        loginEyebrow: "Varnito",
        loginTitle: "Anmelden",
        loginLead: "Melden Sie sich mit Ihrer E-Mail-Adresse und Ihrem Passwort an.",
        loginSubmit: "Anmelden",
        loginForgotPassword: "Passwort vergessen?",
        forgotEyebrow: "Varnito",
        forgotTitle: "Passwort zurücksetzen",
        forgotLead: "Geben Sie Ihre E-Mail-Adresse ein. Falls ein Konto existiert, senden wir Ihnen Anweisungen zum Zurücksetzen des Passworts.",
        forgotSubmit: "E-Mail zum Zurücksetzen senden",
        forgotBackToLogin: "Zurück zur Anmeldung",
        forgotSent: "Prüfen Sie Ihr E-Mail-Postfach auf Anweisungen zum Zurücksetzen des Passworts.",
        resetTitle: "Neues Passwort festlegen",
        resetLead: "Wählen Sie ein neues Passwort mit 10 bis 72 Zeichen, bestehend aus Buchstaben und Zahlen.",
        resetPasswordLabel: "Neues Passwort",
        resetConfirmLabel: "Neues Passwort wiederholen",
        resetSubmit: "Passwort speichern",
        resetSuccess: "Ihr Passwort wurde geändert. Bitte melden Sie sich mit dem neuen Passwort an.",
        onboardingEyebrow: "Varnito Einrichtung",
        onboardingTitle: "Unternehmen anlegen",
        onboardingLead: "Geben Sie die wichtigsten Daten ein, damit Varnito Ihren Arbeitsbereich vorbereiten kann.",
        onboardingSubmit: "Einrichtung abschließen",
        onboardingTimeZones: [
          { value: "Europe/Berlin", label: "Europe/Berlin — Deutschland" },
          { value: "Europe/Vienna", label: "Europe/Vienna — Österreich" },
          { value: "Europe/Zurich", label: "Europe/Zurich — Schweiz" },
        ],
        onboardingFields: {
          companyName: "Firmenname",
          contactPerson: "Ansprechpartner",
          email: "E-Mail",
          phone: "Telefon",
          website: "Website",
          timezone: "Zeitzone",
          industry: "Branche",
          averageOrderValue: "Ungefährer durchschnittlicher Auftragswert in Euro",
          averageOrderValueHint: "Eine grobe Schätzung reicht. Varnito nutzt sie später automatisch, um den ungefähren Wert gewonnener Aufträge zu zeigen.",
          businessHours: "Geschäftszeiten",
          industryPlaceholder: "Bitte wählen",
          selectPlaceholder: "Bitte wählen",
        },
        errors: {
          missingRequired: "Bitte füllen Sie alle Pflichtfelder aus.",
          missingAverageOrderValue: "Bitte geben Sie einen ungefähren durchschnittlichen Auftragswert an.",
          invalidAverageOrderValue: "Bitte geben Sie einen gültigen durchschnittlichen Auftragswert ein.",
          invalidEmail: "Bitte geben Sie eine gültige E-Mail-Adresse ein.",
          invalidTimezone: "Bitte wählen Sie eine gültige Zeitzone.",
          invalidIndustry: "Bitte wählen Sie eine gültige Branche.",
          invalidWebsite: "Die Website muss mit http:// oder https:// beginnen.",
          profilePreparationFailed: "Ihr Profil konnte nicht vorbereitet werden.",
          onboardingFailed: "Die Einrichtung konnte nicht abgeschlossen werden. Bitte versuchen Sie es erneut.",
          loginMissingCredentials: "Bitte geben Sie E-Mail-Adresse und Passwort ein.",
          loginRateLimited: "Zu viele Login-Versuche. Bitte versuchen Sie es später erneut.",
          loginInvalidCredentials: "Ungültige E-Mail-Adresse oder ungültiges Passwort.",
          loginProfilePreparationFailed: "Ihr Profil konnte nicht vorbereitet werden.",
          inactiveMember: "Dieser Mitarbeiterzugang ist nicht mehr aktiv.",
          forgotMissingEmail: "Bitte geben Sie Ihre E-Mail-Adresse ein.",
          forgotRateLimited: "Zu viele Anfragen zum Zurücksetzen des Passworts. Bitte versuchen Sie es später erneut.",
          registerWeakPassword: "Das Passwort muss 10 bis 72 Zeichen lang sein und Buchstaben und Zahlen enthalten.",
          registerConsentRequired: "Bitte akzeptieren Sie AGB und Datenschutzerklärung.",
          registerRateLimited: "Zu viele Registrierungsversuche. Bitte versuchen Sie es später erneut.",
          registerFailed: "Die Registrierung konnte nicht abgeschlossen werden. Bitte versuchen Sie es erneut.",
          confirmationLinkInvalid: "Der Bestätigungslink ist ungültig oder abgelaufen. Falls Sie Ihre E-Mail-Adresse bereits bestätigt haben, melden Sie sich an.",
          resetLinkInvalid: "Der Link zum Zurücksetzen des Passworts ist ungültig oder abgelaufen. Bitte fordern Sie einen neuen Link an.",
          resetMismatch: "Die beiden Passwörter stimmen nicht überein.",
          resetSamePassword: "Das neue Passwort muss sich vom bisherigen Passwort unterscheiden.",
          resetRateLimited: "Zu viele Versuche. Bitte versuchen Sie es später erneut.",
          resetFailed: "Das Passwort konnte nicht geändert werden. Bitte fordern Sie einen neuen Link an.",
        },
      },
      team: {
        duplicateAccess: "Diese E-Mail-Adresse besitzt bereits einen Varnito-Zugang.",
        inviteFailed: "Die Einladung konnte nicht versendet werden.",
        inviteSent: "Einladung wurde versendet.",
        inviteRateLimited: "Zu viele Einladungsversuche. Bitte später erneut versuchen.",
        resendFailed: "Die alte Einladung konnte nicht ersetzt werden.",
        resendRateLimited: "Zu viele Versuche. Bitte später erneut versuchen.",
        removeFailed: "Mitarbeiterzugang konnte nicht entfernt werden.",
        removeRateLimited: "Zu viele Entfernungsversuche. Bitte später erneut versuchen.",
        invalidMember: "Dieser Zugang kann nicht entfernt werden.",
        noInvitation: "Offene Einladung wurde nicht gefunden.",
        invalidEmail: "Bitte geben Sie eine gültige E-Mail-Adresse ein.",
        invalidFullName: "Bitte geben Sie Ihren Namen ein.",
        invalidPassword: "Das Passwort muss mindestens 8 Zeichen haben.",
        passwordMismatch: "Die Passwörter stimmen nicht überein.",
        invalidInvitation: "Der Einladungslink ist ungültig oder abgelaufen.",
        accessRemoved: "Mitarbeiterzugang wurde entfernt.",
        invitationResent: "Einladung wurde erneut versendet.",
        activationFailed: "Der Mitarbeiterzugang konnte nicht aktiviert werden.",
      },
      settings: {
        requiredFields: "Bitte füllen Sie alle erforderlichen Felder aus.",
        invalidEmail: "Bitte geben Sie eine gültige E-Mail-Adresse ein.",
        invalidNotificationEmail: "Bitte geben Sie eine gültige Benachrichtigungs-E-Mail-Adresse ein.",
        invalidTimezone: "Bitte wählen Sie eine gültige Zeitzone.",
        invalidIndustry: "Bitte wählen Sie eine gültige Branche.",
        settingsSaveFailed: "Die Einstellungen konnten nicht gespeichert werden.",
        settingsSaved: "Einstellungen wurden gespeichert.",
        inquiryTypeExists: "Diese Anfrageart existiert bereits.",
        inquiryTypeAdded: "Anfrageart hinzugefügt.",
        inquiryTypeNotAdded: "Anfrageart konnte nicht hinzugefügt werden.",
      },
      inquiryShare: {
        title: "Anfrageformular teilen",
        linkLabel: "Anfrage-Link",
        linkDescription: "Diesen Link können Sie per E-Mail, WhatsApp oder auf Ihrer Website teilen.",
        copyLink: "Link kopieren",
        copied: "Kopiert",
        copyFailed: "Kopieren nicht möglich",
        embedLabel: "Embed-Code",
        embedDescription: "Diesen Code können Sie in Ihre Website einfügen.",
        copyEmbedCode: "Embed-Code kopieren",
        qrLabel: "QR-Code",
        qrDescription: "Diesen QR-Code können Sie ausdrucken oder auf Flyern und Visitenkarten verwenden.",
        qrLoading: "QR-Code wird geladen",
        downloadQrCode: "QR-Code herunterladen",
        downloadFailed: "Download nicht möglich",
        qrAriaLabel: "QR-Code für das Anfrageformular",
        embedTitle: "Anfrageformular",
      },
      contact: {
        eyebrow: "Kontakt",
        title: "Kontakt aufnehmen",
        lead: "Für Rückfragen zu Varnito nutzen Sie bitte die zentrale Kontakt-E-Mail. Wir antworten auf Produkt-, Datenschutz- und Vertragsanfragen über diesen Kanal.",
        emailLabel: "E-Mail",
      },
    },
    landing: {
      metadataTitle: "Varnito – Kundenanfragen sichern für Handwerk & Service",
      siteDescription:
        "Automatische Anfragebestätigungen, Follow-ups und Terminerinnerungen für Handwerker und Dienstleister. Varnito 30 Tage kostenlos testen.",
      kicker: "FÜR HANDWERK & DIENSTLEISTUNGEN",
      heroTitle: "Nie wieder eine Kundenanfrage verlieren.",
      heroLead:
        "Varnito hilft Ihnen, Kundenanfragen automatisch zu bestätigen, rechtzeitig nachzufassen und Ihre Kunden an Termine zu erinnern. Ohne kompliziertes CRM.",
      primaryCta: "30 Tage kostenlos testen",
      secondaryCta: "Demo ansehen",
      supporting: "Keine Einrichtungskosten. Keine Kreditkarte. Keine automatische Abbuchung nach der Testphase.",
      previewDashboardTitle: "Neue Anfrage",
      previewDashboardText: "Zentrale Sicht auf offene Anfragen, Zuständigkeiten und letzte 30 Tage.",
      previewLeadsTitle: "Automatische Follow-ups",
      previewLeadsText: "Wichtige Rückmeldungen und Terminerinnerungen bleiben nachvollziehbar und rechtzeitig im Blick.",
      previewBillingTitle: "30 Tage gratis testen",
      previewBillingText: "Ohne Karte, ohne Einrichtungskosten und ohne automatische Abbuchung nach der Testphase.",
      problemEyebrow: "Das Problem",
      problemTitle: "Für welche Branchen Varnito entwickelt wurde – und welches Problem es löst.",
      problemItems: [
        "Varnito wurde für Handwerksbetriebe, Sanitär- und Heizungsfirmen, Elektriker, Dachdecker, Malerbetriebe, Garten- und Landschaftsbau, KFZ-Werkstätten, Friseure, Barbershops, Kosmetikstudios, Tattoo-Studios, Bau- und Renovierungsbetriebe, Reinigungsunternehmen und andere lokale Dienstleister entwickelt.",
        "Viele ernsthafte Kundenanfragen gehen verloren, weil sie nicht schnell genug bestätigt, nachverfolgt oder an den richtigen Zeitpunkt erinnert werden. Varnito sorgt für eine klare, automatische Absicherung der Anfrage- und Follow-up-Kette.",
      ],
      solutionEyebrow: "Warum Varnito",
      solutionTitle: "Varnito ist kein kompliziertes CRM – sondern eine spezialisierte Lösung zur Absicherung von Kundenanfragen.",
      solutionSteps: [
        { title: "Automatische Anfragebestätigungen", text: "Kunden erhalten schnell und zuverlässig eine Rückmeldung, noch bevor die Anfrage im Alltag untergeht." },
        { title: "Automatische Follow-ups", text: "Offene Anfragen bleiben sichtbar und werden ohne manuellen Aufwand nachverfolgt." },
        { title: "Terminerinnerungen und Reaktivierung", text: "Wichtige Erinnerungen und Kundenreaktivierung unterstützen Ihren Betrieb bei mehr Klarheit und weniger verlorenen Chancen." },
      ],
      benefitsEyebrow: "Vorteile",
      benefitsTitle: "Weniger verlorene Kundenanfragen. Weniger manueller Aufwand.",
      benefits: [
        "Automatische Anfragebestätigungen",
        "Automatische Follow-ups",
        "Terminerinnerungen",
        "Kundenreaktivierung",
        "Mehr Klarheit für Ihr Team",
        "Weniger verlorene Anfragen",
      ],
      functionsEyebrow: "So funktioniert es",
      functionsTitle: "Eine klare, einfache Absicherung jeder Anfrage.",
      functions: [
        { title: "Eine Anfrage kommt rein", text: "Kundenanfragen werden zentral erfasst und nicht im Posteingang oder im Alltag vergessen." },
        { title: "Das Team wird informiert", text: "Zuständigkeiten bleiben sichtbar, damit nicht nur eine Person im Kopf alles weiß." },
        { title: "Folgewirkung bleibt automatisch im Blick", text: "Bestätigungen, Nachfassungen und Erinnerungen laufen sauber und nachvollziehbar." },
      ],
      viewsEyebrow: "Im Alltag spürbar",
      viewsTitle: "Anfragen kommen nicht nur dann, wenn Sie gerade am Schreibtisch sitzen.",
      views: [
        { title: "Sie sind beim Kunden", text: "Die Anfrage bekommt trotzdem eine verlässliche Rückmeldung." },
        { title: "Sie sind unterwegs", text: "Wichtige Nachfassungen bleiben im System sichtbar." },
        { title: "Im Büro ist viel los", text: "Die nächste Zuständigkeit bleibt klar und übertragbar." },
        { title: "Nach Feierabend", text: "Eine eingegangene Anfrage braucht trotzdem eine nachvollziehbare Folge." },
      ],
      pricingEyebrow: "Preis",
      pricingTitle: "Varnito – ein Produkt von Hodzic Digital Services",
      pricingLabel: "Varnito Pro",
      pricingValue: "299 €",
      pricingTaxNote: "zzgl. gesetzlicher USt.",
      pricingCopy: "Wenn schon eine einzige nicht verlorene Kundenchance mehr wert ist als das Monatsabo, kann sich Varnito rechnen. Entscheidend sind Ihre eigenen Zahlen.",
      pricingMeta: [
        "Keine Einrichtungskosten",
        "30 Tage kostenlos testen",
        "Keine automatische Abbuchung nach der Testphase",
      ],
      faqEyebrow: "FAQ",
      faqTitle: "Häufige Fragen.",
      faq: [
        { question: "Für welche Betriebe ist Varnito geeignet?", answer: "Varnito wurde für Handwerksbetriebe, Dienstleistungsunternehmen und lokale Fachbetriebe entwickelt, die regelmäßig Anfragen über ihre Website erhalten." },
        { question: "Ist Varnito ein CRM?", answer: "Nein. Varnito ist keine komplizierte CRM-Lösung, sondern eine spezialisierte Absicherung von Anfragen und Follow-up-Prozessen." },
        { question: "Wie funktioniert die 30-Tage-Testphase?", answer: "Sie testen Varnito mit echten Anfragen und entscheiden danach selbst, ob Sie es weiter nutzen möchten. Keine Kreditkarte oder Zahlungsdaten erforderlich." },
        { question: "Sind die Preise netto oder brutto?", answer: "Alle Preise verstehen sich zzgl. der gesetzlichen Umsatzsteuer. Die Umsatzsteuer wird im Checkout sowie auf der Rechnung separat ausgewiesen." },
        { question: "Muss ich meine Website ersetzen?", answer: "Nein. Varnito arbeitet neben Ihrer bestehenden Website und unterstützt den vorhandenen Anfrageprozess." },
        { question: "Können Mitarbeiter mitarbeiten?", answer: "Ja. Mitarbeiter können eingeladen werden und im Team mitarbeiten." },
        { question: "Kann ich jederzeit kündigen?", answer: "Ja. Sie kündigen im Billing-Bereich oder im Kundenportal. Die Nutzung bleibt bis zum Ende der laufenden Periode verfügbar." },
        { question: "Was passiert nach einer Kündigung?", answer: "Ihr Zugriff endet nach der gebuchten Periode. Ihre Daten bleiben nicht durch Marketing gelöscht, sondern folgen den geltenden Aufbewahrungs- und Löschregeln." },
        { question: "Wie werden meine Daten geschützt?", answer: "Varnito nutzt Mandantentrennung, Supabase, Stripe und technisch notwendige Authentifizierung. Es werden keine unnötigen Tracking-Dienste eingesetzt." },
      ],
      ctaEyebrow: "Im eigenen Betrieb testen",
      ctaTitle: "Wie viele Anfragen möchten Sie dem Zufall überlassen?",
      ctaText: "Testen Sie Varnito 30 Tage im echten Arbeitsalltag und entscheiden Sie anschließend anhand Ihrer eigenen Erfahrung.",
      ctaBackToTop: "Nach oben",
    },
  },
  us: {
    siteDescription:
      "Varnito captures incoming leads, alerts your team instantly, and keeps every follow-up step clear.",
    shared: {
      legalNavLabel: "Legal",
      legalLinks: {
        imprint: "Imprint",
        privacy: "Privacy",
        terms: "Terms",
        withdrawal: "Cancellation",
        contact: "Contact",
      },
      auth: {
        registrationEyebrow: "Varnito",
        registrationTitle: "Start registration",
        registrationLead: "Create your account and set up your company. The one-time free trial starts automatically after successful setup and requires no credit card or payment details.",
        registrationPrice: "$399 / month",
        registrationTaxNote: "Taxes calculated at checkout where applicable.",
        registrationLoginCta: "Go to login",
        registrationHomeCta: "Back to home",
        registrationEmail: "Email",
        registrationPassword: "Password",
        registrationPasswordHint: "At least 10 characters, with letters and numbers.",
        registrationConsentPrefix: "I have read and accept the",
        registrationConsentMiddle: "and the",
        registrationConsentSuffix: ".",
        registrationSubmit: "Create account",
        registrationHaveAccount: "Already registered?",
        registrationSent: "If this email address is not registered yet, we have sent you a confirmation email. Please open the link in it to set up your company. If you already have an account, sign in or reset your password.",
        loginEyebrow: "Varnito",
        loginTitle: "Sign in",
        loginLead: "Use your email address and password to continue.",
        loginSubmit: "Sign in",
        loginForgotPassword: "Forgot your password?",
        forgotEyebrow: "Varnito",
        forgotTitle: "Reset password",
        forgotLead: "Enter your email address and we will send reset instructions if an account exists.",
        forgotSubmit: "Send reset email",
        forgotBackToLogin: "Back to login",
        forgotSent: "Check your inbox for password reset instructions.",
        resetTitle: "Set a new password",
        resetLead: "Choose a new password with 10 to 72 characters, containing letters and numbers.",
        resetPasswordLabel: "New password",
        resetConfirmLabel: "Repeat new password",
        resetSubmit: "Save password",
        resetSuccess: "Your password has been changed. Please sign in with your new password.",
        onboardingEyebrow: "Varnito setup",
        onboardingTitle: "Create your company",
        onboardingLead: "Enter the details Varnito needs to set up your workspace.",
        onboardingSubmit: "Finish setup",
        onboardingTimeZones: [
          { value: "Europe/Berlin", label: "Europe/Berlin — Germany" },
          { value: "Europe/Vienna", label: "Europe/Vienna — Austria" },
          { value: "Europe/Zurich", label: "Europe/Zurich — Switzerland" },
        ],
        onboardingFields: {
          companyName: "Company name",
          contactPerson: "Contact person",
          email: "Email",
          phone: "Phone",
          website: "Website",
          timezone: "Time zone",
          industry: "Industry",
          averageOrderValue: "Approximate average order value in USD",
          averageOrderValueHint: "A rough estimate is enough. Varnito will use it later to show approximate won order value.",
          businessHours: "Business hours",
          industryPlaceholder: "Please select",
          selectPlaceholder: "Please select",
        },
        errors: {
          missingRequired: "Please complete all required fields.",
          missingAverageOrderValue: "Please enter an approximate average order value.",
          invalidAverageOrderValue: "Please enter a valid average order value.",
          invalidEmail: "Please enter a valid email address.",
          invalidTimezone: "Please choose a valid time zone.",
          invalidIndustry: "Please choose a valid industry.",
          invalidWebsite: "The website must start with http:// or https://.",
          profilePreparationFailed: "Your profile could not be prepared.",
          onboardingFailed: "The setup could not be completed. Please try again.",
          loginMissingCredentials: "Please enter your email address and password.",
          loginRateLimited: "Too many sign-in attempts. Please try again later.",
          loginInvalidCredentials: "Invalid email address or password.",
          loginProfilePreparationFailed: "Your profile could not be prepared.",
          inactiveMember: "This team access is no longer active.",
          forgotMissingEmail: "Please enter your email address.",
          forgotRateLimited: "Too many password reset requests. Please try again later.",
          registerWeakPassword: "The password must be 10 to 72 characters long and contain letters and numbers.",
          registerConsentRequired: "Please accept the Terms and the Privacy Policy.",
          registerRateLimited: "Too many registration attempts. Please try again later.",
          registerFailed: "Registration could not be completed. Please try again.",
          confirmationLinkInvalid: "The confirmation link is invalid or expired. If you already confirmed your email address, please sign in.",
          resetLinkInvalid: "The password reset link is invalid or has expired. Please request a new link.",
          resetMismatch: "The two passwords do not match.",
          resetSamePassword: "The new password must be different from your current password.",
          resetRateLimited: "Too many attempts. Please try again later.",
          resetFailed: "The password could not be changed. Please request a new link.",
        },
      },
      team: {
        duplicateAccess: "This email already has a Varnito account.",
        inviteFailed: "The invitation could not be sent.",
        inviteSent: "Invitation sent.",
        inviteRateLimited: "Too many invitation attempts. Please try again later.",
        resendFailed: "The previous invitation could not be replaced.",
        resendRateLimited: "Too many attempts. Please try again later.",
        removeFailed: "Team access could not be removed.",
        removeRateLimited: "Too many removal attempts. Please try again later.",
        invalidMember: "This access cannot be removed.",
        noInvitation: "No pending invitation was found.",
        invalidEmail: "Please enter a valid email address.",
        invalidFullName: "Please enter your name.",
        invalidPassword: "The password must be at least 8 characters long.",
        passwordMismatch: "The passwords do not match.",
        invalidInvitation: "The invitation link is invalid or expired.",
        accessRemoved: "Team access was removed.",
        invitationResent: "Invitation was sent again.",
        activationFailed: "The team access could not be activated.",
      },
      settings: {
        requiredFields: "Please complete all required fields.",
        invalidEmail: "Please enter a valid email address.",
        invalidNotificationEmail: "Please enter a valid notification email address.",
        invalidTimezone: "Please choose a valid time zone.",
        invalidIndustry: "Please choose a valid industry.",
        settingsSaveFailed: "The settings could not be saved.",
        settingsSaved: "Settings saved.",
        inquiryTypeExists: "This inquiry type already exists.",
        inquiryTypeAdded: "Inquiry type added.",
        inquiryTypeNotAdded: "The inquiry type could not be added.",
      },
      inquiryShare: {
        title: "Share inquiry form",
        linkLabel: "Inquiry link",
        linkDescription: "Share this link by email, WhatsApp, or on your website.",
        copyLink: "Copy link",
        copied: "Copied",
        copyFailed: "Copy failed",
        embedLabel: "Embed code",
        embedDescription: "Add this code to your website.",
        copyEmbedCode: "Copy embed code",
        qrLabel: "QR code",
        qrDescription: "Print this QR code or use it on flyers and business cards.",
        qrLoading: "QR code is loading",
        downloadQrCode: "Download QR code",
        downloadFailed: "Download failed",
        qrAriaLabel: "QR code for the inquiry form",
        embedTitle: "Inquiry form",
      },
      contact: {
        eyebrow: "Contact",
        title: "Contact us",
        lead: "For questions about Varnito, please use the central contact email. Product, privacy, and contract requests are handled through this channel.",
        emailLabel: "Email",
      },
    },
    landing: {
      metadataTitle: "Varnito – Lead Follow-Up for Local Service Businesses",
      siteDescription:
        "Automate inquiry confirmations, lead follow-ups and appointment reminders for contractors and local service businesses. Try Varnito free for 30 days.",
      kicker: "BUILT FOR CONTRACTORS & SERVICE BUSINESSES",
      heroTitle: "Never miss a customer inquiry again.",
      heroLead:
        "Varnito helps you automatically confirm customer inquiries, follow up before leads go cold, and remind customers about upcoming appointments. No complicated CRM.",
      primaryCta: "Try Varnito free for 30 days",
      secondaryCta: "View demo",
      supporting: "No setup fees. No credit card required. No automatic charge after the trial.",
      previewDashboardTitle: "New inquiry",
      previewDashboardText: "A single view for open requests, assigned work, and the last 30 days.",
      previewLeadsTitle: "Automatic follow-ups",
      previewLeadsText: "Important responses and reminder workflows stay visible and timely.",
      previewBillingTitle: "Try for 30 days",
      previewBillingText: "No card, no setup fees, and no automatic charge after the trial.",
      problemEyebrow: "The problem",
      problemTitle: "For which industries Varnito was built — and what problem it solves.",
      problemItems: [
        "Varnito was built for contractors, plumbers, HVAC companies, electricians, roofing companies, painting businesses, landscaping companies, auto repair shops, barbershops, beauty salons, tattoo studios, construction and renovation firms, cleaning companies, and other local service businesses.",
        "Many serious customer inquiries are lost because they are not confirmed quickly enough, not followed up on time, or not reactivated when needed. Varnito adds a clear, automated safety net to that process.",
      ],
      solutionEyebrow: "Why Varnito",
      solutionTitle: "Varnito is not a complicated CRM — it is a specialized way to keep customer inquiries from falling through the cracks.",
      solutionSteps: [
        { title: "Automatic inquiry confirmations", text: "Customers receive a fast, reliable response before the inquiry gets buried in daily work." },
        { title: "Automatic follow-ups", text: "Open inquiries stay visible and get followed up without manual effort." },
        { title: "Appointment reminders and reactivation", text: "Important reminders and customer reactivation help your business stay organized and reduce lost opportunities." },
      ],
      benefitsEyebrow: "Benefits",
      benefitsTitle: "Fewer missed customer inquiries. Less manual follow-up.",
      benefits: [
        "Automatic inquiry confirmations",
        "Automatic follow-ups",
        "Appointment reminders",
        "Customer reactivation",
        "Clearer team visibility",
        "Fewer lost leads",
      ],
      functionsEyebrow: "How it works",
      functionsTitle: "A simple, reliable safety net for every inquiry.",
      functions: [
        { title: "An inquiry comes in", text: "Customer requests are captured in one place instead of getting buried in a busy inbox." },
        { title: "Your team is notified", text: "Responsibility stays visible so the next step does not depend on one person remembering it." },
        { title: "The next action stays automatic", text: "Confirmations, follow-ups, and reminders are handled in a clean, trackable workflow." },
      ],
      viewsEyebrow: "Real-life moments",
      viewsTitle: "Leads do not wait until you are sitting at a desk.",
      views: [
        { title: "You’re on a job.", text: "The inquiry still needs a reliable response." },
        { title: "You’re driving.", text: "Important follow-ups still need to remain visible." },
        { title: "The office is busy.", text: "The next responsibility stays clear and transferable." },
        { title: "It’s after business hours.", text: "A serious inquiry still deserves a clear next step." },
      ],
      pricingEyebrow: "Pricing",
      pricingTitle: "Varnito — a product by Hodzic Digital Services",
      pricingLabel: "Varnito Pro",
      pricingValue: "$399",
      pricingTaxNote: "Taxes calculated at checkout where applicable.",
      pricingCopy: "If even one unmissed opportunity is worth more than the monthly subscription, Varnito can quickly pay for itself. Your own numbers decide.",
      pricingMeta: [
        "No setup fees",
        "30-day free trial",
        "No automatic charge after the trial",
      ],
      faqEyebrow: "FAQ",
      faqTitle: "Common questions.",
      faq: [
        { question: "Which businesses is Varnito for?", answer: "Varnito was built for contractors, local service businesses, and trade businesses that receive a steady flow of website inquiries." },
        { question: "Is Varnito a CRM?", answer: "No. Varnito is not a complex CRM, but a focused way to secure inquiry follow-up and improve response consistency." },
        { question: "How does the 30-day trial work?", answer: "You can try Varnito with real inquiries and decide afterwards whether you want to continue. No credit card or payment details are required." },
        { question: "Do prices include taxes?", answer: "No. Applicable taxes are calculated during checkout based on the customer’s location." },
        { question: "Do I need to replace my website?", answer: "No. Varnito works alongside your current website and inquiry flow." },
        { question: "Can team members collaborate?", answer: "Yes. You can invite staff and keep the inquiry workflow visible across the team." },
        { question: "Can I cancel anytime?", answer: "Yes. You can cancel from billing or in the customer portal." },
        { question: "What happens after cancellation?", answer: "Access remains available through the paid period, then ends based on your subscription state." },
        { question: "How is data protected?", answer: "Varnito uses tenant isolation, Supabase, Stripe, and required authentication flows." },
      ],
      ctaEyebrow: "Try it in your real business",
      ctaTitle: "How many leads do you want to leave to chance?",
      ctaText: "Try Varnito with your real workflow for 30 days and make the decision based on your own results.",
      ctaBackToTop: "Back to top",
    },
  },
};

export const getMarketCopy = (market: MarketCode) => COPY[market];
