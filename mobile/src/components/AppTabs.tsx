import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

export type AppTab = "dashboard" | "leads" | "notifications" | "team" | "settings";

export const AppTabs = ({
  activeTab,
  onChange,
  labels,
}: {
  activeTab: AppTab;
  onChange: (tab: AppTab) => void;
  labels: Record<AppTab, string>;
}) => {
  const tabs: AppTab[] = ["dashboard", "leads", "notifications", "team", "settings"];
  const icons: Record<AppTab, string> = {
    dashboard: "⌂",
    leads: "✎",
    notifications: "ℹ",
    team: "👥",
    settings: "☰",
  };

  return (
    <View style={styles.container}>
      {tabs.map((tab) => (
        <Pressable
          key={tab}
          onPress={() => onChange(tab)}
          style={[styles.tab, activeTab === tab && styles.activeTab]}
        >
          <Text style={styles.icon}>{icons[tab]}</Text>
          <Text
            adjustsFontSizeToFit
            numberOfLines={1}
            style={[styles.label, activeTab === tab && styles.activeLabel]}
          >
            {labels[tab]}
          </Text>
        </Pressable>
      ))}
    </View>
  );
};

export const TabSection = ({ children }: { children: ReactNode }) => (
  <View style={styles.section}>{children}</View>
);

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "space-between",
    width: "100%",
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 28,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#0f172a",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  tab: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 58,
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  activeTab: {
    backgroundColor: "#0f172a",
  },
  icon: {
    fontSize: 16,
    lineHeight: 20,
    marginBottom: 2,
    textAlign: "center",
    color: "#0f172a",
  },
  label: {
    fontSize: 10,
    fontWeight: "700",
    color: "#0f172a",
    textAlign: "center",
  },
  activeLabel: {
    color: "#ffffff",
  },
  section: {
    gap: 12,
  },
});
