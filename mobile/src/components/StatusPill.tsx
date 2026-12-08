import { StyleSheet, Text, View } from "react-native";

export const StatusPill = ({ label, tone = "neutral" }: { label: string; tone?: "neutral" | "success" | "warning" | "danger" }) => {
  const colors = {
    neutral: { background: "#e2e8f0", text: "#0f172a" },
    success: { background: "#dcfce7", text: "#166534" },
    warning: { background: "#fef3c7", text: "#92400e" },
    danger: { background: "#fee2e2", text: "#991b1b" },
  };

  const style = colors[tone];

  return (
    <View style={[styles.badge, { backgroundColor: style.background }]}>
      <Text style={[styles.text, { color: style.text }]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  text: {
    fontSize: 12,
    fontWeight: "700",
  },
});
