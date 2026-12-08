import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { getCurrentSession } from "@/lib/supabase";

export type PushRegistrationContext = {
  userId: string;
  companyId?: string | null;
};

const PUSH_TOKEN_STORAGE_KEY = "varnito.expo.push-token";
const pushApiBaseUrl = (process.env.EXPO_PUBLIC_APP_URL ?? "").replace(/\/+$/, "");
const userKey = (userId: string) => `${PUSH_TOKEN_STORAGE_KEY}.${userId}`;
const getPushTokenStorageKey = (context?: PushRegistrationContext) =>
  context?.userId ? `${userKey(context.userId)}${context.companyId ? `.${context.companyId}` : ""}` : PUSH_TOKEN_STORAGE_KEY;

// Serialize registration and logout cleanup so an in-flight POST cannot follow DELETE.
let pushQueue: Promise<unknown> = Promise.resolve();
const enqueue = <T>(operation: () => Promise<T>): Promise<T> => {
  const next = pushQueue.then(operation, operation);
  pushQueue = next.catch(() => undefined);
  return next;
};

const syncPushTokenWithServer = async (token: string, method: "POST" | "DELETE", userId: string) => {
  const session = await getCurrentSession();
  if (!session?.access_token || session.user.id !== userId) throw new Error("Push: Anmeldung fehlt oder Konto wurde gewechselt.");
  if (!pushApiBaseUrl.startsWith("https://")) throw new Error("Push: HTTPS API URL fehlt.");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${pushApiBaseUrl}/api/mobile/push`, {
      method,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ token, platform: Platform.OS, deviceName: Device.deviceName ?? null, userAgent: `expo-${Platform.OS}` }),
    });
    // The server scopes DELETE to the authenticated user. 404 means no owned registration.
    if (method === "DELETE" && response.status === 404) return;
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.ok !== true) throw new Error(`Push ${method}: HTTP ${response.status}`);
  } finally {
    clearTimeout(timeout);
  }
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export const getStoredPushToken = async (context?: PushRegistrationContext) => {
  if (!(await SecureStore.isAvailableAsync())) return null;
  return (await SecureStore.getItemAsync(getPushTokenStorageKey(context))) || null;
};

export const clearStoredPushToken = (context?: PushRegistrationContext) => enqueue(async () => {
  if (!context?.userId || !(await SecureStore.isAvailableAsync())) return;
  const keys = new Set([getPushTokenStorageKey(context), userKey(context.userId), PUSH_TOKEN_STORAGE_KEY]);
  const tokens = new Set<string>();
  for (const key of keys) {
    const token = await SecureStore.getItemAsync(key);
    if (token) tokens.add(token);
  }
  for (const token of tokens) await syncPushTokenWithServer(token, "DELETE", context.userId);
  // Retain local cleanup information until every owned server token is deactivated.
  for (const key of keys) await SecureStore.deleteItemAsync(key);
});

export const registerForPushNotifications = (context?: PushRegistrationContext) => enqueue(async () => {
  if (!context?.userId || !context.companyId || !Device.isDevice) return null;
  if (Platform.OS !== "ios" && Platform.OS !== "android") return null;
  if (!(await SecureStore.isAvailableAsync())) return null;
  const session = await getCurrentSession();
  if (session?.user.id !== context.userId) return null;
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "default", importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250], lightColor: "#1f6feb",
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== "granted") return null;
  const token = (await Notifications.getExpoPushTokenAsync({ projectId: "ffcea744-f86d-4944-92c5-f7ceb81f7f06" })).data;
  if (!token) return null;
  const keys = new Set([getPushTokenStorageKey(context), userKey(context.userId), PUSH_TOKEN_STORAGE_KEY]);
  const previous = new Set<string>();
  for (const key of keys) {
    const stored = await SecureStore.getItemAsync(key);
    if (stored && stored !== token) previous.add(stored);
  }
  for (const stored of previous) await syncPushTokenWithServer(stored, "DELETE", context.userId);
  // Persist the token before POST, including for a lost server response, so logout can clean it up.
  await SecureStore.setItemAsync(userKey(context.userId), token);
  await SecureStore.setItemAsync(getPushTokenStorageKey(context), token);
  await SecureStore.deleteItemAsync(PUSH_TOKEN_STORAGE_KEY);
  // Always resync, even when the device token has not changed.
  await syncPushTokenWithServer(token, "POST", context.userId);
  return token;
});
