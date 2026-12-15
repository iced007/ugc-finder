import { useMutation, useQuery } from "convex/react";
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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "@jora/backend/convex/_generated/api";
import { colors, radius, spacing, type } from "@/lib/theme";
import { usernameSchema } from "@/lib/validation/username";

function UsernameStep() {
  const setUsername = useMutation(api.users.setUsername);
  const [username, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const check = usernameSchema.safeParse(username);
  const available = useQuery(api.users.isUsernameAvailable, check.success ? { username } : "skip");

  let status = "";
  if (username !== "") {
    if (!check.success) status = check.error.issues[0].message;
    else if (available === undefined) status = "Checking…";
    else status = available ? "Username available" : "Username taken";
  }

  async function submit() {
    setError(null);
    if (!check.success) {
      setError(check.error.issues[0].message);
      return;
    }
    if (!available) {
      setError(available === false ? "That username is already taken." : "Still checking the username. Try again.");
      return;
    }
    setPending(true);
    try {
      await setUsername({ username });
    } catch (e) {
      console.error(e);
      setError("We couldn't save your username. Please try again.");
      setPending(false);
    }
  }

  return (
    <>
      <Text style={styles.title}>Pick a username</Text>
      <Text style={styles.helper}>Your username is your public handle.</Text>
      <Text style={styles.label}>Username</Text>
      <TextInput
        style={styles.input}
        value={username}
        onChangeText={setValue}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!pending}
        accessibilityLabel="Username"
      />
      {status ? (
        <Text style={check.success && available !== false ? styles.helper : styles.error}>{status}</Text>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable
        style={[styles.primary, pending && styles.disabled]}
        onPress={submit}
        disabled={pending}
        accessibilityRole="button"
      >
        {pending ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Continue</Text>}
      </Pressable>
    </>
  );
}

function RoleStep() {
  const setRole = useMutation(api.users.setRole);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setPending(true);
    try {
      await setRole({ role: "creator" });
    } catch (e) {
      console.error(e);
      setError("We couldn't save your choice. Please try again.");
      setPending(false);
    }
  }

  return (
    <>
      <Text style={styles.title}>Welcome to JORA</Text>
      <Text style={styles.helper}>This app is for creators. Brands sign up on jora.bd.</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable
        style={[styles.primary, pending && styles.disabled]}
        onPress={submit}
        disabled={pending}
        accessibilityRole="button"
      >
        {pending ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Continue as a creator</Text>}
      </Pressable>
    </>
  );
}

export default function Onboarding() {
  const me = useQuery(api.users.me);

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.fill}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.wordmark} accessibilityRole="header">
            JORA
          </Text>
          {me === undefined || me === null ? (
            <ActivityIndicator color={colors.primary} accessibilityLabel="Loading" />
          ) : me.username === undefined ? (
            <UsernameStep />
          ) : (
            <RoleStep />
          )}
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
  disabled: { opacity: 0.6 },
});
