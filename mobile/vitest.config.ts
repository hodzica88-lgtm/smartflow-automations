import path from "node:path";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    env: {
      EXPO_PUBLIC_APP_URL: "https://app.example",
      EXPO_PUBLIC_SUPABASE_URL: "https://supabase.example",
      EXPO_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
    },
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
});
