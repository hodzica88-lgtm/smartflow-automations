export type LanguageOption = "de" | "en";

export type LeadStatus = "new" | "contacted" | "successful" | "unsuccessful";

export type NotificationType = "info" | "success" | "warning" | "alert";

export type TeamMember = {
  id: string;
  name: string;
  role: string;
  status: string;
};

export type LeadRecord = {
  id: string;
  name: string;
  status: LeadStatus;
  type?: string;
  createdAt: string;
};

export type AppNotification = {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  createdAt: string;
  isRead?: boolean;
};

export type OwnerPeriod = "today" | "7d" | "30d" | "month" | "all";

export type OwnerCustomer = {
  id: string;
  name: string;
  website: string | null;
  contactEmail: string;
  market: "de" | "us" | "unknown";
  registeredAt: string;
  accountStatus: string;
  trialStartedAt: string | null;
  trialEndsAt: string | null;
  remainingTrialDays: number | null;
  subscriptionStatus: string;
  paymentStatus: string;
  lastActivityAt: string;
  isCanceled: boolean;
};

export type OwnerDashboard = {
  period: OwnerPeriod;
  overview: {
    registeredCompanies: number;
    activeTrials: number;
    expiredTrials: number;
    payingCustomers: number | null;
    activeSubscriptions: number | null;
    canceledSubscriptions: number;
    mrrMinor: { eur: number; usd: number } | null;
    grossPaymentsMinor: { eur: number; usd: number } | null;
    netRevenueMinor: { eur: number; usd: number } | null;
    newRegistrations: number;
    trialToPayingCohortSize: number;
    trialToPayingConversion: number | null;
  };
  customers: OwnerCustomer[];
  analytics: {
    available: boolean;
    period: OwnerPeriod;
    visitorCount: number | null;
    pageViews: number | null;
    demoCalls: number | null;
    registrationsStarted: number | null;
    registrationsCompleted: number | null;
    trialsStarted: number | null;
    checkoutCalls: number | null;
    successfulSubscriptions: number | null;
    visitorSources: null;
  };
  dataSources: {
    supabase: "available";
    stripe: "available" | "unavailable";
    posthog: "unavailable";
    heycatch: "unavailable";
  };
};
