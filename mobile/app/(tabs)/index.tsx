import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { router } from "expo-router";

import { Card, ScreenShell, Section } from "@/components/ScreenShell";
import { StatusPill } from "@/components/StatusPill";
import { useAuthSession } from "@/hooks/useAuthSession";
import { getCopy } from "@/lib/i18n";
import {
  fetchCurrentCompanyContext,
  fetchOwnerDashboard,
  signOut,
  type OwnerDashboardData,
  type OwnerPeriod,
} from "@/lib/supabase";
import type { OwnerCustomer } from "@/types";

const formatMinor = (value: number, currency: "eur" | "usd") =>
  new Intl.NumberFormat(currency === "eur" ? "de-DE" : "en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    maximumFractionDigits: 0,
  }).format(value / 100);

const formatDate = (value: string | null) => {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString("de-DE") : value;
};

export default function TabsIndex() {
  const { session, loading: authLoading } = useAuthSession();
  const copy = getCopy("de");
  const [owner, setOwner] = useState(false);
  const [contextLoading, setContextLoading] = useState(true);
  const [ownerLoading, setOwnerLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<OwnerPeriod>("30d");
  const [dashboard, setDashboard] = useState<OwnerDashboardData | null>(null);
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!session) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setContextLoading(false);
      router.replace("/(auth)/login");
      return;
    }
    void fetchCurrentCompanyContext()
      .then((context) => setOwner(context?.accessState === "platform-owner" && context.isPrimaryOwner))
      .catch(() => setOwner(false))
      .finally(() => setContextLoading(false));
  }, [authLoading, session]);

  const loadOwner = useCallback(async (selectedPeriod: OwnerPeriod, silent = false) => {
    if (!silent) setOwnerLoading(true);
    setError(null);
    try {
      setDashboard(await fetchOwnerDashboard(selectedPeriod));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : copy.ownerRefreshError);
    } finally {
      setOwnerLoading(false);
      setRefreshing(false);
    }
  }, [copy.ownerRefreshError]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (owner) void loadOwner(period);
  }, [owner, period, loadOwner]);

  const onRefresh = () => {
    setRefreshing(true);
    void loadOwner(period, true);
  };

  const filteredCustomers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return dashboard?.customers ?? [];
    return (dashboard?.customers ?? []).filter((customer) =>
      customer.name.toLowerCase().includes(term) ||
      customer.contactEmail.toLowerCase().includes(term) ||
      (customer.website ?? "").toLowerCase().includes(term),
    );
  }, [dashboard, search]);

  if (authLoading || contextLoading) {
    return (
      <ScreenShell>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", minHeight: 300 }}>
          <ActivityIndicator />
        </View>
      </ScreenShell>
    );
  }

  if (!owner) {
    return (
      <ScreenShell>
        <Card>
          <Text style={{ fontSize: 24, fontWeight: "900", color: "#0f172a", marginBottom: 8 }}>{copy.welcome}</Text>
          <StatusPill label={copy.signedIn} tone="success" />
          <Pressable
            onPress={() => void signOut().then(() => router.replace("/(auth)/login"))}
            style={{ marginTop: 18, alignSelf: "flex-start", backgroundColor: "#0f172a", borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12 }}
          >
            <Text style={{ color: "#fff", fontWeight: "800" }}>{copy.signOut}</Text>
          </Pressable>
        </Card>
      </ScreenShell>
    );
  }

  const periods: [OwnerPeriod, string][] = [
    ["today", copy.ownerToday],
    ["7d", copy.owner7d],
    ["30d", copy.owner30d],
    ["month", copy.ownerMonth],
    ["all", copy.ownerAll],
  ];

  const overviewCards = dashboard ? [
    [copy.ownerRegistered, String(dashboard.overview.registeredCompanies)],
    [copy.ownerTrials, String(dashboard.overview.activeTrials)],
    [copy.ownerExpiredTrials, String(dashboard.overview.expiredTrials)],
    [copy.ownerPaying, String(dashboard.overview.payingCustomers)],
    [copy.ownerActiveSubscriptions, String(dashboard.overview.activeSubscriptions)],
    [copy.ownerCanceledSubscriptions, String(dashboard.overview.canceledSubscriptions)],
    [copy.ownerNewRegistrations, String(dashboard.overview.newRegistrations)],
  ] : [];

  return (
    <ScreenShell padding={16} refreshControl={{ refreshing, onRefresh }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <View>
          <Text style={{ fontSize: 28, fontWeight: "900", color: "#0f172a" }}>{copy.ownerDashboard}</Text>
          <Text style={{ color: "#b45309", fontWeight: "700", marginTop: 2 }}>{copy.ownerReadOnly}</Text>
        </View>
        <Pressable onPress={() => void signOut().then(() => router.replace("/(auth)/login"))}>
          <Text style={{ color: "#64748b", fontWeight: "700" }}>{copy.signOut}</Text>
        </Pressable>
      </View>

      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {periods.map(([value, label]) => (
          <Pressable
            key={value}
            onPress={() => setPeriod(value)}
            style={{ paddingHorizontal: 11, paddingVertical: 8, borderRadius: 999, backgroundColor: period === value ? "#0f172a" : "#e8edf5" }}
          >
            <Text style={{ color: period === value ? "#fff" : "#334155", fontWeight: "800", fontSize: 12 }}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {error ? <Card><Text style={{ color: "#b91c1c", fontWeight: "700" }}>{error}</Text></Card> : null}
      {ownerLoading && !dashboard ? (
        <Card><ActivityIndicator /></Card>
      ) : dashboard ? (
        <Section>
          <Text style={{ fontSize: 18, fontWeight: "900", color: "#0f172a" }}>{copy.ownerOverview}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {overviewCards.map(([label, value]) => (
              <Card key={label} style={{ width: "47%" }}>
                <Text style={{ color: "#64748b", fontSize: 12, lineHeight: 16 }}>{label}</Text>
                <Text style={{ color: "#0f172a", fontSize: 24, fontWeight: "900", marginTop: 6 }}>{value}</Text>
              </Card>
            ))}
            <Card style={{ width: "47%" }}>
              <Text style={{ color: "#64748b", fontSize: 12 }}>{copy.ownerMrr}</Text>
              {dashboard.dataSources.stripe === "available" ? (
                <View style={{ marginTop: 6, gap: 4 }}>
                  <Text style={{ fontWeight: "900", color: "#0f172a" }}>EUR {formatMinor(dashboard.overview.mrrMinor.eur, "eur")}</Text>
                  <Text style={{ fontWeight: "900", color: "#0f172a" }}>USD {formatMinor(dashboard.overview.mrrMinor.usd, "usd")}</Text>
                </View>
              ) : <Text style={{ marginTop: 6, color: "#b45309", fontWeight: "800" }}>{copy.ownerUnavailable}</Text>}
            </Card>
            <Card style={{ width: "47%" }}>
              <Text style={{ color: "#64748b", fontSize: 12 }}>{copy.ownerCollected}</Text>
              {dashboard.dataSources.stripe === "available" ? (
                <View style={{ marginTop: 6, gap: 4 }}>
                  <Text style={{ fontWeight: "900", color: "#0f172a" }}>EUR {formatMinor(dashboard.overview.collectedPaymentsMinor.eur, "eur")}</Text>
                  <Text style={{ fontWeight: "900", color: "#0f172a" }}>USD {formatMinor(dashboard.overview.collectedPaymentsMinor.usd, "usd")}</Text>
                </View>
              ) : <Text style={{ marginTop: 6, color: "#b45309", fontWeight: "800" }}>{copy.ownerUnavailable}</Text>}
            </Card>
            <Card style={{ width: "47%" }}>
              <Text style={{ color: "#64748b", fontSize: 12 }}>{copy.ownerConversion}</Text>
              <Text style={{ color: "#0f172a", fontSize: 24, fontWeight: "900", marginTop: 6 }}>
                {dashboard.overview.trialToPayingConversion === null ? "-" : `${dashboard.overview.trialToPayingConversion}%`}
              </Text>
            </Card>
          </View>

          <Text style={{ fontSize: 18, fontWeight: "900", color: "#0f172a", marginTop: 8 }}>{copy.ownerCustomers}</Text>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={copy.ownerSearch}
            style={{ borderWidth: 1, borderColor: "#dbe3ef", backgroundColor: "#fff", borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 }}
          />
          {filteredCustomers.length === 0 ? (
            <Card><Text style={{ color: "#64748b" }}>{copy.ownerNoCustomers}</Text></Card>
          ) : filteredCustomers.map((customer: OwnerCustomer) => (
            <Pressable key={customer.id} onPress={() => setExpandedId(expandedId === customer.id ? null : customer.id)}>
              <Card>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: "900", color: "#0f172a", fontSize: 16 }}>{customer.name}</Text>
                    <Text style={{ color: "#64748b", marginTop: 3 }}>{customer.contactEmail}</Text>
                  </View>
                  <StatusPill
                    label={customer.market.toUpperCase()}
                    tone={customer.market === "unknown" ? "neutral" : "warning"}
                  />
                </View>
                {expandedId === customer.id ? (
                  <View style={{ marginTop: 14, gap: 6, borderTopWidth: 1, borderTopColor: "#edf1f7", paddingTop: 12 }}>
                    <Detail label={copy.ownerWebsite} value={customer.website ?? "-"} />
                    <Detail label={copy.ownerMarket} value={customer.market.toUpperCase()} />
                    <Detail label={copy.ownerRegisteredAt} value={formatDate(customer.registeredAt)} />
                    <Detail label={copy.ownerAccountStatus} value={customer.accountStatus} />
                    <Detail label={copy.ownerTrialStart} value={formatDate(customer.trialStartedAt)} />
                    <Detail label={copy.ownerTrialEnd} value={formatDate(customer.trialEndsAt)} />
                    <Detail label={copy.ownerTrialRemaining} value={customer.remainingTrialDays === null ? "-" : `${customer.remainingTrialDays}`} />
                    <Detail label={copy.ownerSubscriptionStatus} value={customer.subscriptionStatus} />
                    <Detail label={copy.ownerPaymentStatus} value={customer.paymentStatus} />
                    <Detail label={copy.ownerLastActivity} value={formatDate(customer.lastActivityAt)} />
                  </View>
                ) : null}
              </Card>
            </Pressable>
          ))}

          <Text style={{ fontSize: 18, fontWeight: "900", color: "#0f172a", marginTop: 8 }}>{copy.ownerAnalytics}</Text>
          {dashboard.analytics.available ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              {[
                [copy.ownerVisitors, dashboard.analytics.visitorCount],
                [copy.ownerPageViews, dashboard.analytics.pageViews],
                [copy.ownerDemos, dashboard.analytics.demoCalls],
                [copy.ownerRegistrationsStarted, dashboard.analytics.registrationsStarted],
                [copy.ownerRegistrationsCompleted, dashboard.analytics.registrationsCompleted],
                [copy.ownerTrialsStarted, dashboard.analytics.trialsStarted],
                [copy.ownerCheckoutCalls, dashboard.analytics.checkoutCalls],
                [copy.ownerSuccessfulSubscriptions, dashboard.analytics.successfulSubscriptions],
              ].map(([label, value]) => (
                <Card key={String(label)} style={{ width: "47%" }}>
                  <Text style={{ color: "#64748b", fontSize: 12 }}>{String(label)}</Text>
                  <Text style={{ color: "#0f172a", fontSize: 22, fontWeight: "900", marginTop: 6 }}>
                    {typeof value === "number" ? value : "-"}
                  </Text>
                </Card>
              ))}
            </View>
          ) : (
            <Card><Text style={{ color: "#64748b" }}>{copy.ownerUnavailable}</Text></Card>
          )}
          <Card>
            <Text style={{ fontWeight: "900", color: "#0f172a" }}>{copy.ownerVisitorSources}</Text>
            <Text style={{ color: "#64748b", marginTop: 5 }}>{copy.ownerSourcesUnavailable}</Text>
          </Card>
        </Section>
      ) : null}
    </ScreenShell>
  );
}

const Detail = ({ label, value }: { label: string; value: string }) => (
  <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
    <Text style={{ color: "#64748b", flex: 1 }}>{label}</Text>
    <Text style={{ color: "#0f172a", fontWeight: "700", flex: 1, textAlign: "right" }}>{value}</Text>
  </View>
);
