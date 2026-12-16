import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from "@expo-google-fonts/inter";
import { PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold, useFonts } from "@expo-google-fonts/plus-jakarta-sans";
import { useConvexAuth, useQuery } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { api } from "@jora/backend/convex/_generated/api";
import { convex } from "@/lib/convex";
import { colors } from "@/lib/theme";

const key = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
if (!key) {
  throw new Error("EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY is not set. See apps/mobile/.env.example.");
}
const publishableKey: string = key;

// Keep the splash screen up until the brand fonts are ready (they ship inside the app).
void SplashScreen.preventAutoHideAsync();

type GateState = "loading" | "signedOut" | "onboarding" | "creator" | "webOnly";

/** Decides which screens exist. A screen whose guard is false cannot be opened. */
function useGateState(): GateState {
  const { isLoaded, isSignedIn } = useAuth();
  const { isLoading, isAuthenticated } = useConvexAuth();
  // users.me returns null for a signed-out caller, so only ask once Convex has the token.
  const me = useQuery(api.users.me, isAuthenticated ? {} : "skip");

  if (!isLoaded || isLoading) return "loading";
  if (!isSignedIn) return "signedOut";
  // Signed in, but Convex has no token yet or the users row is not there yet.
  if (!isAuthenticated || me === undefined || me === null) return "loading";
  if (me.username === undefined || me.role === undefined) return "onboarding";
  return me.role === "creator" ? "creator" : "webOnly";
}

function Screens() {
  const state = useGateState();

  return (
    <View style={styles.fill}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
        <Stack.Protected guard={state === "signedOut"}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={state === "onboarding"}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={state === "creator"}>
          <Stack.Screen name="(creator)" />
        </Stack.Protected>
        <Stack.Protected guard={state === "webOnly"}>
          <Stack.Screen name="web-only" />
        </Stack.Protected>
        {/* The 11.3 count screen only exists while loading, hidden behind the spinner,
            so the navigator always has a route. */}
        <Stack.Protected guard={state === "loading"}>
          <Stack.Screen name="index" />
        </Stack.Protected>
      </Stack>
      {state === "loading" ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} accessibilityLabel="Loading" />
        </View>
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  // The names match `fonts` in lib/theme.ts.
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  // If loading fails, go on with the system font rather than a blank screen.
  const fontsReady = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (fontsReady) void SplashScreen.hideAsync();
  }, [fontsReady]);

  if (!fontsReady) return null;

  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        <StatusBar style="dark" />
        <Screens />
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.canvas },
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.canvas,
  },
});
