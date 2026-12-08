import { useEffect } from "react";
import { View, ActivityIndicator, Text } from "react-native";

export default function LoginScreen() {
  useEffect(() => {
    console.log("Auth route loaded");
  }, []);

  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <ActivityIndicator size="large" />
      <Text>Varnito</Text>
    </View>
  );
}
