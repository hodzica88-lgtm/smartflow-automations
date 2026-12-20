import type { ReactNode } from "react";
import { RefreshControl, ScrollView, StyleSheet, View, type RefreshControlProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type ScreenShellProps = {
  children: ReactNode;
  padding?: number;
  refreshControl?: RefreshControlProps;
};

export const ScreenShell = ({ children, padding = 20, refreshControl }: ScreenShellProps) => (
  <SafeAreaView style={styles.safeArea} edges={['top']}>
    <ScrollView
      bounces={false}
      contentContainerStyle={[styles.content, { paddingHorizontal: padding, paddingTop: 8, paddingBottom: 24 }]}
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl ? <RefreshControl {...refreshControl} /> : undefined}
    >
      {children}
    </ScrollView>
  </SafeAreaView>
);

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f5f7fb",
  },
  content: {
    flexGrow: 1,
    gap: 16,
  },
});

export const Section = ({ children }: { children: ReactNode }) => (
  <View style={localSectionStyles.section}>{children}</View>
);

const localSectionStyles = StyleSheet.create({
  section: { gap: 12 },
});

export const Card = ({ children, style }: { children: ReactNode; style?: object }) => (
  <View style={[localCardStyles.card, style]}>{children}</View>
);

const localCardStyles = StyleSheet.create({
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 16,
    shadowColor: "#0f172a",
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 2,
  },
});
