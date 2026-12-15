import { useSignInWithApple } from "@clerk/expo/apple";
import * as AppleAuthentication from "expo-apple-authentication";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { radius, spacing, type } from "@/lib/theme";

type Props = { mode: "sign-in" | "sign-up" };

/**
 * Apple's own button (black, full width, the height of the other buttons).
 * Clerk's hook signs in an existing user or signs up a new one; a new user then
 * goes through the 11.4 onboarding, so a hidden Apple email is fine.
 */
export function AppleButton({ mode }: Props) {
  const { startAppleAuthenticationFlow } = useSignInWithApple();
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void AppleAuthentication.isAvailableAsync().then(setAvailable);
  }, []);

  if (!available) return null;

  async function start() {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const { createdSessionId, setActive } = await startAppleAuthenticationFlow();
      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
      } else {
        setError("Apple sign-in did not finish. Please try again.");
      }
    } catch (caught) {
      // The user closed Apple's sheet: nothing to report.
      if ((caught as { code?: string } | null)?.code === "ERR_REQUEST_CANCELED") return;
      console.error(caught);
      setError("Apple sign-in did not finish. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.wrap}>
      <AppleAuthentication.AppleAuthenticationButton
        buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
        buttonType={
          mode === "sign-up"
            ? AppleAuthentication.AppleAuthenticationButtonType.SIGN_UP
            : AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN
        }
        cornerRadius={radius.control}
        onPress={() => void start()}
        style={styles.button}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8, marginBottom: 8 },
  button: { width: "100%", height: spacing.cta },
  error: { ...type.label, color: "#B3261E" },
});
