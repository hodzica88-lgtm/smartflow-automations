import { useState } from "react";
import { router } from "expo-router";
import { Pressable, Text, TextInput, View } from "react-native";

import { ScreenShell } from "@/components/ScreenShell";
import { signInWithEmail } from "@/lib/supabase";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signIn = async () => {
    setLoading(true);
    setError(null);
    const { error: signInError } = await signInWithEmail(email, password);
    setLoading(false);
    if (signInError) {
      setError("Anmeldung fehlgeschlagen.");
      return;
    }
    router.replace("/(tabs)");
  };

  return (
    <ScreenShell>
      <View style={{ gap: 10, marginTop: 48 }}>
        <Text style={{ fontSize: 32, fontWeight: "900", color: "#0f172a" }}>Varnito</Text>
        <Text style={{ color: "#64748b", marginBottom: 12 }}>Mit deinem Varnito-Konto anmelden</Text>
        <TextInput
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="E-Mail"
          value={email}
          onChangeText={setEmail}
          style={{ borderWidth: 1, borderColor: "#dbe3ef", backgroundColor: "#fff", borderRadius: 14, padding: 14 }}
        />
        <TextInput
          secureTextEntry
          placeholder="Passwort"
          value={password}
          onChangeText={setPassword}
          style={{ borderWidth: 1, borderColor: "#dbe3ef", backgroundColor: "#fff", borderRadius: 14, padding: 14 }}
        />
        {error ? <Text style={{ color: "#b91c1c" }}>{error}</Text> : null}
        <Pressable
          disabled={loading || !email.trim() || !password}
          onPress={() => void signIn()}
          style={{ backgroundColor: "#0f172a", borderRadius: 14, padding: 16, alignItems: "center", opacity: loading ? 0.6 : 1 }}
        >
          <Text style={{ color: "#fff", fontWeight: "800" }}>{loading ? "Anmelden..." : "Anmelden"}</Text>
        </Pressable>
      </View>
    </ScreenShell>
  );
}
