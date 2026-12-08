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

  return (
    <View style={styles.container}>
      {tabs.map((tab) => (
        <Pressable
          key={tab}
          onPress={() => onChange(tab)}
          style={[styles.tab, activeTab === tab && styles.activeTab]}
        >
          <Text style={[styles.label, activeTab === tab && styles.activeLabel]}>{labels[tab]}</Text>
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
    flexWrap: "wrap",
    gap: 8,
    padding: 8,
    borderRadius: 18,
    backgroundColor: "#e2e8f0",
  },
  tab: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  activeTab: {
    backgroundColor: "#0f172a",
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0f172a",
  },
  activeLabel: {
    color: "#ffffff",
  },
  section: {
    gap: 12,
  },
});
