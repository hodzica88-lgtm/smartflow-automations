type PublicEnv = {
  appUrl: string;
  stripePublishableKey?: string;
  vapidPublicKey?: string;
  posthogPublicKey?: string;
  posthogHost?: string;
  supabaseAnonKey: string;
  supabaseUrl: string;
};

type ServerEnv = PublicEnv & {
  brevoApiKey?: string;
  brevoSenderEmail?: string;
  brevoSenderName?: string;
  heycatchApiKey?: string;
  openAiApiKey?: string;
  openAiModel?: string;
  supportEmail?: string;
  supportOwnerAlertEmail?: string;
  supportFromName?: string;
  supportWebhookSecret?: string;
  analyticsEventsEnabled: boolean;
  partnerMeteringEnabled: boolean;
  partnerProvisioningEnabled: boolean;
  partnerApiEnabled: boolean;
  partnerProviderGatewayEnabled: boolean;
  vapidPrivateKey?: string;
  vapidSubject?: string;
  stripeSecretKey?: string;
  stripeWebhookSecret?: string;
  posthogApiKey?: string;
  posthogHost?: string;
  supabaseServiceRoleKey: string;
  internalApiSecret?: string;
  operatorUserIds: string[];
  operatorUserEmails: string[];
};

type RequiredEnvKey =
  | "NEXT_PUBLIC_SUPABASE_ANON_KEY"
  | "NEXT_PUBLIC_SUPABASE_URL"
  | "SUPABASE_SERVICE_ROLE_KEY";

const getOptionalEnv = (key: string) => {
  const value = process.env[key];

  return value && value.trim().length > 0 ? value : undefined;
};

const getBooleanEnv = (key: string, fallback: boolean) => {
  const value = getOptionalEnv(key);

  if (!value) {
    return fallback;
  }

  const normalized = value.toLowerCase();
  if (normalized === "1" || normalized === "true" || normalized === "yes") {
    return true;
  }

  if (normalized === "0" || normalized === "false" || normalized === "no") {
    return false;
  }

  return fallback;
};

const getListEnv = (key: string) =>
  (getOptionalEnv(key) ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter((value) => value.length > 0);

const getRequiredEnv = (key: RequiredEnvKey) => {
  const value = getOptionalEnv(key);

  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
};

const getRequiredPublicEnv = (
  value: string | undefined,
  key: "NEXT_PUBLIC_SUPABASE_ANON_KEY" | "NEXT_PUBLIC_SUPABASE_URL",
) => {
  const trimmedValue = value?.trim();

  if (!trimmedValue) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return trimmedValue;
};

export const publicEnv: PublicEnv = {
  appUrl:
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000",
  stripePublishableKey:
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim() || undefined,
  vapidPublicKey:
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || undefined,
  posthogPublicKey:
    process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim() || undefined,
  posthogHost:
    process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "https://eu.i.posthog.com",
  supabaseAnonKey: getRequiredPublicEnv(
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  ),
  supabaseUrl: getRequiredPublicEnv(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    "NEXT_PUBLIC_SUPABASE_URL",
  ),
};

export const isValidVapidSubject = (value: string | undefined) => {
  if (!value) {
    return false;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return false;
  }

  if (trimmed.startsWith("mailto:")) {
    return trimmed.length > "mailto:".length;
  }

  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

export const loadServerEnv = (): ServerEnv => {
  if (typeof window !== "undefined") {
    throw new Error("Server environment variables cannot be loaded in the browser.");
  }

  return {
    ...publicEnv,
    brevoApiKey: getOptionalEnv("BREVO_API_KEY"),
    brevoSenderEmail: getOptionalEnv("BREVO_SENDER_EMAIL"),
    brevoSenderName: getOptionalEnv("BREVO_SENDER_NAME"),
    heycatchApiKey: getOptionalEnv("HEYCATCH_API_KEY"),
    openAiApiKey: getOptionalEnv("OPENAI_API_KEY"),
    openAiModel: getOptionalEnv("OPENAI_MODEL"),
    supportEmail: getOptionalEnv("SUPPORT_EMAIL"),
    supportOwnerAlertEmail: getOptionalEnv("SUPPORT_OWNER_ALERT_EMAIL"),
    supportFromName: getOptionalEnv("SUPPORT_FROM_NAME"),
    supportWebhookSecret: getOptionalEnv("SUPPORT_WEBHOOK_SECRET"),
    analyticsEventsEnabled: getBooleanEnv("ANALYTICS_EVENTS_ENABLED", true),
    partnerMeteringEnabled: getBooleanEnv("PARTNER_METERING_ENABLED", false),
    partnerProvisioningEnabled: getBooleanEnv("PARTNER_PROVISIONING_ENABLED", false),
    partnerApiEnabled: getBooleanEnv("PARTNER_API_ENABLED", false),
    partnerProviderGatewayEnabled: getBooleanEnv("PARTNER_PROVIDER_GATEWAY_ENABLED", false),
    vapidPrivateKey: getOptionalEnv("VAPID_PRIVATE_KEY"),
    vapidSubject: getOptionalEnv("VAPID_SUBJECT"),
    stripeSecretKey: getOptionalEnv("STRIPE_SECRET_KEY"),
    stripeWebhookSecret: getOptionalEnv("STRIPE_WEBHOOK_SECRET"),
    posthogApiKey: getOptionalEnv("POSTHOG_API_KEY"),
    posthogHost: getOptionalEnv("POSTHOG_HOST") || "https://eu.i.posthog.com",
    supabaseServiceRoleKey: getRequiredEnv("SUPABASE_SERVICE_ROLE_KEY"),
    internalApiSecret: getOptionalEnv("INTERNAL_API_SECRET"),
    operatorUserIds: getListEnv("OPERATOR_USER_IDS"),
    operatorUserEmails: getListEnv("OPERATOR_USER_EMAILS").map((value) =>
      value.toLowerCase(),
    ),
  };
};

export const getPushIntegrationStatus = () => {
  const serverEnv = loadServerEnv();

  return {
    configured:
      Boolean(publicEnv.vapidPublicKey) &&
      Boolean(serverEnv.vapidPrivateKey) &&
      isValidVapidSubject(serverEnv.vapidSubject),
  };
};

export const getIntegrationStatus = () => {
  const serverEnv = loadServerEnv();

  return {
    brevo: Boolean(serverEnv.brevoApiKey && serverEnv.brevoSenderEmail),
    stripe: Boolean(
      publicEnv.stripePublishableKey && serverEnv.stripeSecretKey,
    ),
    push: Boolean(
      publicEnv.vapidPublicKey &&
        serverEnv.vapidPrivateKey &&
        isValidVapidSubject(serverEnv.vapidSubject),
    ),
    supabase: Boolean(publicEnv.supabaseUrl && publicEnv.supabaseAnonKey),
  };
};
