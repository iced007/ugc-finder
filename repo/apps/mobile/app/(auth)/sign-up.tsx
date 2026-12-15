import { useSignUp, useSSO } from "@clerk/expo";
import * as AuthSession from "expo-auth-session";
import { Link } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppleButton } from "@/components/AppleButton";
import { colors, radius, spacing, type } from "@/lib/theme";

WebBrowser.maybeCompleteAuthSession();

export default function SignUp() {
  const { signUp, errors, fetchStatus } = useSignUp();
  const { startSSOFlow } = useSSO();
  const [emailAddress, setEmailAddress] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const busy = fetchStatus === "fetching" || googleBusy;

  async function submit() {
    setNotice(null);
    const { error } = await signUp.password({ emailAddress, password });
    if (error) return;

    const { error: sendError } = await signUp.verifications.sendEmailCode();
    if (sendError) return;

    setVerifying(true);
  }

  async function verify() {
    const { error } = await signUp.verifications.verifyEmailCode({ code });
    if (error) return;

    await signUp.finalize();
  }

  async function google() {
    setNotice(null);
    setGoogleBusy(true);
    try {
      const { createdSessionId, setActive } = await startSSOFlow({
        strategy: "oauth_google",
        redirectUrl: AuthSession.makeRedirectUri({ scheme: "jora" }),
      });
      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
      } else {
        setNotice("Google sign-in did not finish. Please try again.");
      }
    } catch (error) {
      console.error(error);
      setNotice("Google sign-in did not finish. Please try again.");
    } finally {
      setGoogleBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.fill}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.wordmark} accessibilityRole="header">
            JORA
          </Text>
          <Text style={styles.title}>{verifying ? "Check your email" : "Create your account"}</Text>

          {verifying ? null : <AppleButton mode="sign-up" />}

          {verifying ? (
            <>
              <Text style={styles.helper}>We sent a code to {emailAddress}.</Text>
              <Text style={styles.label}>Code</Text>
              <TextInput
                style={styles.input}
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                accessibilityLabel="Email code"
              />
              {errors.fields.code ? <Text style={styles.error}>{errors.fields.code.message}</Text> : null}
              <Pressable
                style={[styles.primary, busy && styles.disabled]}
                onPress={verify}
                disabled={busy}
                accessibilityRole="button"
              >
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Verify</Text>}
              </Pressable>
              <Pressable
                style={styles.ghost}
                onPress={() => signUp.verifications.sendEmailCode()}
                accessibilityRole="button"
              >
                <Text style={styles.ghostText}>Send a new code</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                value={emailAddress}
                onChangeText={setEmailAddress}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                accessibilityLabel="Email"
              />
              {errors.fields.emailAddress ? (
                <Text style={styles.error}>{errors.fields.emailAddress.message}</Text>
              ) : null}

              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="new-password"
                textContentType="newPassword"
                accessibilityLabel="Password"
              />
              {errors.fields.password ? <Text style={styles.error}>{errors.fields.password.message}</Text> : null}

              {notice ? <Text style={styles.error}>{notice}</Text> : null}

              <Pressable
                style={[styles.primary, busy && styles.disabled]}
                onPress={submit}
                disabled={busy}
                accessibilityRole="button"
              >
                {fetchStatus === "fetching" ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryText}>Create account</Text>
                )}
              </Pressable>

              <Pressable
                style={[styles.secondary, busy && styles.disabled]}
                onPress={google}
                disabled={busy}
                accessibilityRole="button"
              >
                {googleBusy ? (
                  <ActivityIndicator color={colors.ink} />
                ) : (
                  <Text style={styles.secondaryText}>Continue with Google</Text>
                )}
              </Pressable>

              <Link href="/sign-in" style={styles.link} accessibilityRole="link">
                Already have an account? Sign in
              </Link>
            </>
          )}
          <View nativeID="clerk-captcha" />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  fill: { flex: 1 },
  content: { padding: spacing.gutter, gap: 8 },
  wordmark: { ...type.h2, color: colors.primary, letterSpacing: 2, marginBottom: 16 },
  title: { ...type.h1, color: colors.ink, marginBottom: 8 },
  helper: { ...type.body, color: colors.inkSoft },
  label: { ...type.label, color: colors.ink, marginTop: 8 },
  input: {
    ...type.body,
    minHeight: spacing.tap,
    paddingHorizontal: 12,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.field,
    backgroundColor: colors.card,
    color: colors.ink,
  },
  error: { ...type.label, color: "#B3261E" },
  primary: {
    minHeight: spacing.cta,
    marginTop: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.control,
    backgroundColor: colors.primary,
  },
  primaryText: { ...type.button, color: "#fff" },
  secondary: {
    minHeight: spacing.cta,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.inkSoft,
    backgroundColor: colors.card,
  },
  secondaryText: { ...type.button, color: colors.ink },
  ghost: { minHeight: spacing.tap, alignItems: "center", justifyContent: "center" },
  ghostText: { ...type.button, color: colors.primary },
  link: { ...type.button, color: colors.primary, textAlign: "center", paddingVertical: 14 },
  disabled: { opacity: 0.6 },
});
