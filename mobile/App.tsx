import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useMemo, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { AppTabs, type AppTab } from "@/components/AppTabs";
import { Card, ScreenShell } from "@/components/ScreenShell";
import { OwnerDashboard } from "@/components/OwnerDashboard";
import { StatusPill } from "@/components/StatusPill";
import { useAuthSession } from "@/hooks/useAuthSession";
import { getCopy, type AppLanguage } from "@/lib/i18n";
import { clearStoredPushToken, registerForPushNotifications } from "@/lib/notifications";
import {
  fetchAppNotifications,
  fetchCurrentCompanyContext,
  fetchDashboardLeads,
  fetchTeamUsers,
  getCompanyAccessErrorMessage,
  getCurrentSession,
  sendPasswordResetLink,
  signInWithEmail,
  signOut,
  updatePassword,
  type CompanyAccessState,
} from "@/lib/supabase";
import type { LeadStatus } from "@/lib/tenant";
import type { AppNotification, LeadRecord } from "@/types";

const leadStatuses: Record<LeadStatus, { label: string; tone: "neutral" | "success" | "warning" | "danger" }> = {
  new: { label: "Neu", tone: "neutral" },
  contacted: { label: "Kontaktiert", tone: "warning" },
  successful: { label: "Erfolgreich", tone: "success" },
  unsuccessful: { label: "Nicht erfolgreich", tone: "danger" },
};

const getLeadStatus = (status: LeadStatus, language: AppLanguage) => {
  const langMap: Record<LeadStatus, string> = {
    new: language === "de" ? "Neu" : "New",
    contacted: language === "de" ? "Kontaktiert" : "Contacted",
    successful: language === "de" ? "Erfolgreich" : "Successful",
    unsuccessful: language === "de" ? "Nicht erfolgreich" : "Unsuccessful",
  };

  return langMap[status];
};

const getNotificationTypeLabel = (type: string, language: AppLanguage) => {
  const value = type.toLowerCase();

  if (value === "success") {
    return language === "de" ? "Erfolgreich" : "Successful";
  }

  if (value === "warning") {
    return language === "de" ? "Warnung" : "Warning";
  }

  if (value === "alert") {
    return language === "de" ? "Hinweis" : "Alert";
  }

  return language === "de" ? "Info" : "Info";
};

const getTeamRoleLabel = (role: string | null | undefined, language: AppLanguage) => {
  const normalized = (role ?? "member").toLowerCase();

  if (normalized === "owner") {
    return language === "de" ? "Owner" : "Owner";
  }

  if (normalized === "admin") {
    return language === "de" ? "Admin" : "Admin";
  }

  return language === "de" ? "Mitglied" : "Member";
};

const getTeamStatusLabel = (status: string | null | undefined, language: AppLanguage) => {
  const normalized = (status ?? "pending").toLowerCase();

  if (normalized === "active" || normalized === "aktiv") {
    return language === "de" ? "Aktiv" : "Active";
  }

  return language === "de" ? "Ausstehend" : "Pending";
};

const getTabLabels = (language: AppLanguage): Record<AppTab, string> => ({
  dashboard: language === "de" ? "Start" : "Dashboard",
  leads: language === "de" ? "Anfragen" : "Leads",
  notifications: language === "de" ? "Info" : "Notifications",
  team: "Team",
  settings: language === "de" ? "Mehr" : "More",
});

const formatFriendlyDate = (isoDate: string, language: AppLanguage) => {
  const date = new Date(isoDate);

  return new Intl.DateTimeFormat(language === "de" ? "de-DE" : "en-US", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
};

const getDefaultLanguage = (): AppLanguage => {
  const deviceLanguage = Intl.DateTimeFormat().resolvedOptions().locale ?? "en-US";

  return deviceLanguage.toLowerCase().startsWith("de") ? "de" : "en";
};

const AppHeader = ({ language, onToggleLanguage }: { language: AppLanguage; onToggleLanguage: () => void }) => {
  const copy = getCopy(language);

  return (
    <View style={styles.headerRow}>
      <View>
        <Text style={styles.companyName}>{copy.appName}</Text>
        <Text style={styles.subtitle}>{copy.welcome}</Text>
      </View>
      <Pressable onPress={onToggleLanguage} style={styles.languageButton}>
        <Text style={styles.languageText}>{language === "de" ? "EN" : "DE"}</Text>
      </Pressable>
    </View>
  );
};

const DashboardScreen = ({ language, onToggleLanguage }: { language: AppLanguage; onToggleLanguage: () => void }) => {
  const copy = getCopy(language);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const run = async () => {
      try {
        const rows = await fetchDashboardLeads();
        if (active) {
          setLeads(rows);
          setError(null);
        }
      } catch (caughtError) {
        if (active) {
          const message = getCompanyAccessErrorMessage(caughtError, language);
          setError(message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void run();
    return () => {
      active = false;
    };
  }, [language]);

  const metrics = [
    { label: copy.openLeads, value: String(leads.length), tone: "neutral" },
    { label: copy.contacted, value: String(leads.filter((lead) => lead.status === "contacted").length), tone: "warning" },
    { label: copy.successful, value: String(leads.filter((lead) => lead.status === "successful").length), tone: "success" },
    { label: copy.unsuccessful, value: String(leads.filter((lead) => lead.status === "unsuccessful").length), tone: "danger" },
  ];

  return (
    <ScreenShell>
      <AppHeader language={language} onToggleLanguage={onToggleLanguage} />
      <StatusPill label={copy.healthyStatus} tone="success" />
      {loading ? (
        <Card><Text style={styles.bodyText}>{language === "de" ? "Dashboard wird geladen…" : "Loading dashboard…"}</Text></Card>
      ) : null}
      {error ? <Card><Text style={styles.bodyText}>{error}</Text></Card> : null}
      <View style={styles.metricGrid}>
        {metrics.map((metric) => (
          <Card key={metric.label} style={styles.metricCard}>
            <Text style={styles.metricValue}>{metric.value}</Text>
            <Text style={styles.metricLabel}>{metric.label}</Text>
          </Card>
        ))}
      </View>
      <Card>
        <Text style={styles.sectionTitle}>{copy.appName}</Text>
        <Text style={styles.bodyText}>
          {language === "de"
            ? "Das Dashboard greift auf die reale Varnito-Datenbasis des angemeldeten Unternehmens zu."
            : "The dashboard reads from the real Varnito data for the signed-in company."}
        </Text>
      </Card>
    </ScreenShell>
  );
};

const LeadsScreen = ({ language, onToggleLanguage }: { language: AppLanguage; onToggleLanguage: () => void }) => {
  const copy = getCopy(language);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const run = async () => {
      try {
        const rows = await fetchDashboardLeads();
        if (active) {
          setLeads(rows);
          setError(null);
        }
      } catch (error) {
        if (active) {
          const message = getCompanyAccessErrorMessage(error, language);
          setError(message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void run();
    return () => {
      active = false;
    };
  }, [language]);

  return (
    <ScreenShell>
      <AppHeader language={language} onToggleLanguage={onToggleLanguage} />
      <Text style={styles.heading}>{copy.leads}</Text>
      {loading ? <Card><Text style={styles.bodyText}>{language === "de" ? "Anfragen werden geladen…" : "Loading leads…"}</Text></Card> : null}
      {error ? <Card><Text style={styles.bodyText}>{error}</Text></Card> : null}
      <View style={styles.stack}>
        {!loading && !error && leads.length === 0 ? <Card><Text style={styles.bodyText}>{copy.noData}</Text></Card> : null}
        {leads.map((lead) => (
          <Card key={lead.id}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>{lead.name}</Text>
              <StatusPill label={getLeadStatus(lead.status, language)} tone={leadStatuses[lead.status].tone} />
            </View>
            <Text style={styles.metaText}>{lead.type ?? "Anfrage"}</Text>
            <Text style={styles.metaText}>{formatFriendlyDate(lead.createdAt, language)}</Text>
          </Card>
        ))}
      </View>
    </ScreenShell>
  );
};

const NotificationsScreen = ({ language, onToggleLanguage }: { language: AppLanguage; onToggleLanguage: () => void }) => {
  const copy = getCopy(language);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const run = async () => {
      try {
        const rows = await fetchAppNotifications();
        if (active) {
          setNotifications(rows);
          setError(null);
        }
      } catch (error) {
        if (active) {
          const message = getCompanyAccessErrorMessage(error, language);
          setError(message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void run();
    return () => {
      active = false;
    };
  }, [language]);

  return (
    <ScreenShell>
      <AppHeader language={language} onToggleLanguage={onToggleLanguage} />
      <Text style={styles.heading}>{copy.notifications}</Text>
      {loading ? <Card><Text style={styles.bodyText}>{language === "de" ? "Mitteilungen werden geladen…" : "Loading notifications…"}</Text></Card> : null}
      {error ? <Card><Text style={styles.bodyText}>{error}</Text></Card> : null}
      <View style={styles.stack}>
        {!loading && !error && notifications.length === 0 ? <Card><Text style={styles.bodyText}>{copy.noData}</Text></Card> : null}
        {notifications.map((notification) => (
          <Card key={notification.id}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>{notification.title}</Text>
              <StatusPill label={getNotificationTypeLabel(notification.type, language)} tone={notification.type === "success" ? "success" : notification.type === "warning" ? "warning" : notification.type === "alert" ? "danger" : "neutral"} />
            </View>
            <Text style={styles.bodyText}>{notification.message}</Text>
            <Text style={styles.metaText}>{formatFriendlyDate(notification.createdAt, language)}</Text>
          </Card>
        ))}
      </View>
    </ScreenShell>
  );
};

const TeamScreen = ({ language, onToggleLanguage }: { language: AppLanguage; onToggleLanguage: () => void }) => {
  const copy = getCopy(language);
  const [members, setMembers] = useState<Array<{ id: string; name: string; role: string; status: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const run = async () => {
      try {
        const rows = await fetchTeamUsers();
        if (active) {
          setMembers(rows);
          setError(null);
        }
      } catch (error) {
        if (active) {
          setError(getCompanyAccessErrorMessage(error, language));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void run();
    return () => {
      active = false;
    };
  }, [language]);

  return (
    <ScreenShell>
      <AppHeader language={language} onToggleLanguage={onToggleLanguage} />
      <Text style={styles.heading}>{copy.teamMembers}</Text>
      {loading ? <Card><Text style={styles.bodyText}>{language === "de" ? "Team wird geladen…" : "Loading team…"}</Text></Card> : null}
      {error ? <Card><Text style={styles.bodyText}>{error}</Text></Card> : null}
      <View style={styles.stack}>
        {!loading && !error && members.length === 0 ? <Card><Text style={styles.bodyText}>{copy.noData}</Text></Card> : null}
        {members.map((member) => (
          <Card key={member.id}>
            <Text style={styles.cardTitle}>{member.name}</Text>
            <Text style={styles.metaText}>{getTeamRoleLabel(member.role, language)}</Text>
            <StatusPill label={getTeamStatusLabel(member.status, language)} tone={member.status === "Aktiv" || member.status === "Active" ? "success" : "warning"} />
          </Card>
        ))}
      </View>
    </ScreenShell>
  );
};

const SettingsScreen = ({ language, onToggleLanguage, onSignOut }: { language: AppLanguage; onToggleLanguage: () => void; onSignOut: () => void }) => {
  const copy = getCopy(language);

  return (
    <ScreenShell>
      <AppHeader language={language} onToggleLanguage={onToggleLanguage} />
      <Text style={styles.heading}>{copy.settings}</Text>
      <Card>
        <Text style={styles.sectionTitle}>{copy.language}</Text>
        <Pressable onPress={onToggleLanguage} style={styles.primaryAction}>
          <Text style={styles.primaryActionText}>{language === "de" ? "Deutsch / English" : "Deutsch / English"}</Text>
        </Pressable>
      </Card>
      <Card>
        <Pressable onPress={onSignOut} style={styles.dangerAction}>
          <Text style={styles.primaryActionText}>{copy.signOut}</Text>
        </Pressable>
      </Card>
    </ScreenShell>
  );
};

const AppContent = () => {
  const { session, loading, error: sessionError } = useAuthSession();
  const sessionUserId = session?.user?.id ?? null;
  const sessionUserKey = session
    ? `${session.user.id}:${session.user.email?.trim().toLowerCase() ?? ""}`
    : null;
  const logoutInProgress = useRef(false);
  const [activeTab, setActiveTab] = useState<AppTab>("dashboard");
  const [language, setLanguage] = useState<AppLanguage>("en");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [companyAccessError, setCompanyAccessError] = useState<string | null>(null);
  const [companyAccessState, setCompanyAccessState] = useState<CompanyAccessState | null>(null);
  const [currentCompanyId, setCurrentCompanyId] = useState<string | null>(null);
  const [contextUserKey, setContextUserKey] = useState<string | null>(null);
  const [isPrimaryOwner, setIsPrimaryOwner] = useState(false);

  const getStatusCopy = (state: CompanyAccessState | null) => {
    switch (state) {
      case "platform-owner":
        return language === "de" ? "Plattformbetreiber: Zugriff freigeschaltet" : "Platform owner: access granted";
      case "active-access":
        return language === "de" ? "Zugang aktiviert" : "Access enabled";
      case "blocked-access":
        return language === "de" ? "Kein freigeschalteter Zugang" : "Access not unlocked";
      case "technical-error":
        return language === "de" ? "Technischer Ladefehler" : "Technical loading error";
      default:
        return null;
    }
  };

  const getAccessErrorCopy = (state: CompanyAccessState | null) => {
    switch (state) {
      case "blocked-access":
        return language === "de"
          ? "Der Kunde hat aktuell keinen freigeschalteten Zugriff auf die App. Bitte prüfe die aktive Testphase oder das aktive Abonnement."
          : "This customer currently has no unlocked app access. Please check the active trial or active subscription.";
      case "technical-error":
        return language === "de"
          ? "Die Kundendaten konnten derzeit nicht geladen werden. Bitte versuche es später erneut."
          : "The customer data could not be loaded at the moment. Please try again later.";
      default:
        return null;
    }
  };


  useEffect(() => {
    if (!sessionUserId || !sessionUserKey) {
      setCompanyAccessError(null);
      setCompanyAccessState(null);
      setCurrentCompanyId(null);
      setContextUserKey(null);
      setIsPrimaryOwner(false);
      return;
    }

    let cancelled = false;
    // Hide the previous account's dashboard until the new session context is verified.
    setCompanyAccessError(null);
    setCompanyAccessState(null);
    setCurrentCompanyId(null);
    setContextUserKey(null);
    setIsPrimaryOwner(false);
    const evaluateCompanyContext = async () => {
      try {
        const companyContext = await fetchCurrentCompanyContext();
        if (cancelled || logoutInProgress.current) return;
        const nextState = companyContext?.accessState ?? null;

        setCompanyAccessState(nextState);
        setCurrentCompanyId(companyContext?.companyId ?? null);
        setIsPrimaryOwner(companyContext?.isPrimaryOwner ?? false);
        setContextUserKey(sessionUserKey);

        if (nextState === "blocked-access") {
          setCompanyAccessError(getAccessErrorCopy(nextState) ?? getCompanyAccessErrorMessage(new Error("blocked-access"), language));
          return;
        }

        setCompanyAccessError(null);

        if (companyContext?.companyId && companyContext.hasAppAccess && companyContext.isOwner && sessionUserId && !cancelled && !logoutInProgress.current) {
          void registerForPushNotifications({
            userId: sessionUserId,
            companyId: companyContext.companyId,
          }).catch((error: unknown) => {
            if (!cancelled && !logoutInProgress.current) {
              Alert.alert("Push", error instanceof Error ? error.message : "Push synchronization failed.");
            }
          });
        }
      } catch (error) {
        if (cancelled || logoutInProgress.current) return;
        setCurrentCompanyId(null);
        setCompanyAccessState("technical-error");
        setContextUserKey(sessionUserKey);
        setCompanyAccessError(getCompanyAccessErrorMessage(error, language));
      }
    };

    void evaluateCompanyContext();
    return () => { cancelled = true; };
  }, [sessionUserId, sessionUserKey]);

  useEffect(() => {
    let active = true;

    const hydrateLanguage = async () => {
      try {
        const savedLanguage = await AsyncStorage.getItem("varnito-language");
        if (!active) {
          return;
        }

        if (savedLanguage === "de" || savedLanguage === "en") {
          setLanguage(savedLanguage);
          return;
        }

        setLanguage(getDefaultLanguage());
      } catch {
        if (active) {
          setLanguage(getDefaultLanguage());
        }
      }
    };

    void hydrateLanguage();
    return () => {
      active = false;
    };
  }, []);

  const copy = useMemo(() => getCopy(language), [language]);

  const handleToggleLanguage = async () => {
    const nextLanguage = language === "de" ? "en" : "de";
    setLanguage(nextLanguage);
    await AsyncStorage.setItem("varnito-language", nextLanguage);
  };

  const handleSignIn = async () => {
    setSubmitting(true);

    try {
      const currentSession = await getCurrentSession();
      if (
        currentSession?.user.id &&
        currentSession.user.email?.trim().toLowerCase() !== email.trim().toLowerCase()
      ) {
        await clearStoredPushToken({
          userId: currentSession.user.id,
          companyId: currentSession.user.id === session?.user.id ? currentCompanyId : null,
        });
      }

      const { error } = await signInWithEmail(email.trim(), password);

      if (error) {
        Alert.alert(copy.loginTitle, error.message || copy.connectHint);
      }
    } catch (error) {
      Alert.alert(copy.loginTitle, error instanceof Error ? error.message : copy.connectHint);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email.trim()) {
      Alert.alert(copy.resetPasswordTitle, copy.email);
      return;
    }

    setResetLoading(true);

    try {
      const { error } = await sendPasswordResetLink(email.trim());

      if (error) {
        Alert.alert(copy.resetPasswordTitle, error.message);
      } else {
        setResetSent(true);
        Alert.alert(copy.resetPasswordTitle, copy.resetPasswordSent);
      }
    } catch (error) {
      Alert.alert(copy.resetPasswordTitle, error instanceof Error ? error.message : copy.connectHint);
    } finally {
      setResetLoading(false);
    }
  };

  const handleUpdatePassword = async () => {
    if (!newPassword.trim() || newPassword.trim().length < 6) {
      Alert.alert(copy.resetPasswordTitle, copy.password);
      return;
    }

    setResetLoading(true);

    try {
      const { error } = await updatePassword(newPassword.trim());

      if (error) {
        Alert.alert(copy.resetPasswordTitle, error.message);
      } else {
        setResetMode(false);
        setResetSent(false);
        setNewPassword("");
        Alert.alert(copy.resetPasswordTitle, copy.resetPasswordSuccess);
      }
    } catch (error) {
      Alert.alert(copy.resetPasswordTitle, error instanceof Error ? error.message : copy.connectHint);
    } finally {
      setResetLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (logoutInProgress.current) return;
    logoutInProgress.current = true;
    try {
      const logoutUserId = session?.user?.id;
      const logoutCompanyId = currentCompanyId;

      if (logoutUserId) {
        await clearStoredPushToken({ userId: logoutUserId, companyId: logoutCompanyId });
      }

      const { error } = await signOut();
      if (error) throw error;
      setCurrentCompanyId(null);
      setCompanyAccessError(null);
      setCompanyAccessState(null);
    } catch (error) {
      Alert.alert(copy.signOut, error instanceof Error ? error.message : copy.connectHint);
    } finally {
      logoutInProgress.current = false;
    }
  };

  // Platform operators are authenticated, but cannot read customer data without a tenant.
  const platformOwnerWithoutCompany = !loading && !sessionError && !!session &&
    companyAccessState === "platform-owner" && !currentCompanyId;

  if (session && contextUserKey !== sessionUserKey) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0f172a" />
        <Text style={styles.loadingText}>{copy.appName}</Text>
      </View>
    );
  }

  if (isPrimaryOwner && companyAccessState === "platform-owner" && session) {
    return <OwnerDashboard language={language} onSignOut={handleSignOut} />;
  }

  if (platformOwnerWithoutCompany) {
    return (
      <View style={styles.authCardWrap}>
        <Card style={styles.authCard}>
          <Text style={styles.authTitle}>
            {language === "de" ? "Plattformbetreiber" : "Platform owner"}
          </Text>
          <Text style={styles.authSubtitle}>
            {language === "de" ? "Zugang freigeschaltet" : "Access enabled"}
          </Text>
          <Text style={styles.helperText}>
            {language === "de"
              ? "Diesem Konto ist kein Kundenunternehmen zugeordnet. Die Plattformverwaltung erfolgt im Web."
              : "This account has no assigned customer company. Manage the platform on the web."}
          </Text>
          <Pressable onPress={handleSignOut} style={styles.dangerAction}>
            <Text style={styles.primaryActionText}>{copy.signOut}</Text>
          </Pressable>
        </Card>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0f172a" />
        <Text style={styles.loadingText}>{copy.appName}</Text>
        <Text style={styles.helperText}>{language === "de" ? "Sitzung wird geladen…" : "Loading session…"}</Text>
      </View>
    );
  }

  if (sessionError) {
    return (
      <View style={styles.authCardWrap}>
        <Card style={styles.authCard}>
          <Text style={styles.authTitle}>{copy.loginTitle}</Text>
          <Text style={styles.authSubtitle}>{sessionError}</Text>
          <Text style={styles.helperText}>{copy.connectHint}</Text>
          <Pressable onPress={handleSignOut} style={styles.dangerAction}>
            <Text style={styles.primaryActionText}>{copy.signOut}</Text>
          </Pressable>
        </Card>
      </View>
    );
  }

  if (companyAccessError) {
    const accessStatusText = getStatusCopy(companyAccessState);
    const accessDetailText = getAccessErrorCopy(companyAccessState) ?? companyAccessError;

    return (
      <View style={styles.authCardWrap}>
        <Card style={styles.authCard}>
          <Text style={styles.authTitle}>{copy.loginTitle}</Text>
          {accessStatusText ? <Text style={styles.authSubtitle}>{accessStatusText}</Text> : null}
          <Text style={styles.helperText}>{accessDetailText}</Text>
          <Pressable onPress={handleSignOut} style={styles.dangerAction}>
            <Text style={styles.primaryActionText}>{copy.signOut}</Text>
          </Pressable>
        </Card>
      </View>
    );
  }

  if (!session) {
    return (
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 32 : 0}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.authKeyboardScroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          onScrollBeginDrag={() => Keyboard.dismiss()}
        >
          <Pressable style={{ flex: 1 }} onPress={Keyboard.dismiss}>
            <Card style={styles.authCard}>
              <View style={styles.authHeaderRow}>
                <Text style={styles.authTitle}>{resetMode ? copy.resetPasswordTitle : copy.loginTitle}</Text>
                <Pressable onPress={handleToggleLanguage} style={styles.languageButtonCompact}>
                  <Text style={styles.languageText}>{language === "de" ? "EN" : "DE"}</Text>
                </Pressable>
              </View>
              <Text style={styles.authSubtitle}>{resetMode ? copy.resetPasswordSubtitle : copy.loginSubtitle}</Text>
              <TextInput
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                onChangeText={setEmail}
                placeholder={copy.email}
                style={styles.input}
                value={email}
                returnKeyType="next"
                onSubmitEditing={() => Keyboard.dismiss()}
              />
              {!resetMode && (
                <TextInput
                  autoCapitalize="none"
                  autoCorrect={false}
                  onChangeText={setPassword}
                  placeholder={copy.password}
                  secureTextEntry
                  style={styles.input}
                  value={password}
                  returnKeyType="done"
                  onSubmitEditing={() => Keyboard.dismiss()}
                />
              )}
              {resetMode ? (
                <>
                  <TextInput
                    autoCapitalize="none"
                    autoCorrect={false}
                    onChangeText={setNewPassword}
                    placeholder={copy.newPassword}
                    secureTextEntry
                    style={styles.input}
                    value={newPassword}
                    returnKeyType="done"
                    onSubmitEditing={() => Keyboard.dismiss()}
                  />
                  <Pressable onPress={handleUpdatePassword} style={styles.primaryAction} disabled={resetLoading}>
                    <Text style={styles.primaryActionText}>{resetLoading ? "…" : copy.setPassword}</Text>
                  </Pressable>
                </>
              ) : (
                <Pressable onPress={handleSignIn} style={styles.primaryAction} disabled={submitting}>
                  <Text style={styles.primaryActionText}>{submitting ? "…" : copy.signIn}</Text>
                </Pressable>
              )}
              <Pressable onPress={() => { setResetMode((current) => !current); setResetSent(false); setNewPassword(""); Keyboard.dismiss(); }}>
                <Text style={styles.linkText}>{resetMode ? copy.signIn : copy.resetPassword}</Text>
              </Pressable>
              {resetSent && <Text style={styles.helperText}>{copy.resetPasswordSent}</Text>}
              {!resetMode && <Text style={styles.helperText}>{copy.connectHint}</Text>}
              {resetMode && !resetSent && <Text style={styles.helperText}>{copy.resetPasswordSubtitle}</Text>}
            </Card>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  const renderedScreen = (() => {
    switch (activeTab) {
      case "dashboard":
        return <DashboardScreen language={language} onToggleLanguage={handleToggleLanguage} />;
      case "leads":
        return <LeadsScreen language={language} onToggleLanguage={handleToggleLanguage} />;
      case "notifications":
        return <NotificationsScreen language={language} onToggleLanguage={handleToggleLanguage} />;
      case "team":
        return <TeamScreen language={language} onToggleLanguage={handleToggleLanguage} />;
      default:
        return <SettingsScreen language={language} onToggleLanguage={handleToggleLanguage} onSignOut={handleSignOut} />;
    }
  })();

  return (
    <>
      <StatusBar style="dark" />
      <View style={styles.appRoot}>
        <View style={styles.contentArea}>
          {renderedScreen}
        </View>
        <View style={styles.tabWrapper}>
          <AppTabs activeTab={activeTab} labels={getTabLabels(language)} onChange={setActiveTab} />
        </View>
      </View>
    </>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.rootSafeArea} edges={['top']}>
        <AppContent />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  rootSafeArea: {
    flex: 1,
    backgroundColor: "#f5f7fb",
  },
  appRoot: {
    flex: 1,
    backgroundColor: "#f5f7fb",
  },
  contentArea: {
    flex: 1,
  },
  authKeyboardScroll: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
    minHeight: "100%",
  },
  authCardWrap: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
  },
  authCard: {
    gap: 14,
  },
  authTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0f172a",
  },
  authSubtitle: {
    fontSize: 14,
    color: "#475569",
  },
  input: {
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#dfe7f3",
    fontSize: 16,
    color: "#0f172a",
  },
  primaryAction: {
    backgroundColor: "#0f172a",
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 12,
  },
  dangerAction: {
    backgroundColor: "#991b1b",
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 12,
  },
  primaryActionText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
  helperText: {
    fontSize: 12,
    color: "#475569",
    lineHeight: 18,
  },
  linkText: {
    color: "#0f172a",
    fontSize: 14,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  companyName: {
    fontSize: 26,
    fontWeight: "800",
    color: "#0f172a",
  },
  subtitle: {
    fontSize: 12,
    color: "#475569",
  },
  languageButton: {
    backgroundColor: "#dbeafe",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  languageButtonCompact: {
    backgroundColor: "#dbeafe",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignSelf: "flex-start",
  },
  authHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  languageText: {
    color: "#0f172a",
    fontWeight: "700",
  },
  metricGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  metricCard: {
    width: "48%",
  },
  metricValue: {
    fontSize: 26,
    fontWeight: "800",
    color: "#0f172a",
  },
  metricLabel: {
    marginTop: 6,
    color: "#475569",
    fontSize: 13,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
  },
  bodyText: {
    color: "#475569",
    fontSize: 14,
    lineHeight: 20,
  },
  heading: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0f172a",
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
    flexShrink: 1,
  },
  metaText: {
    color: "#475569",
    fontSize: 12,
    marginTop: 8,
  },
  stack: {
    gap: 12,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f5f7fb",
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    color: "#0f172a",
    fontWeight: "700",
  },
  tabWrapper: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 0,
    backgroundColor: "#f5f7fb",
  },
});
