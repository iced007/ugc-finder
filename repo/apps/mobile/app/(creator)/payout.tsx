import { api } from "@jora/backend/convex/_generated/api";
import { PAYOUT_METHODS, type PayoutMethod } from "@jora/backend/convex/lib/validation";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, fonts, radius, spacing, type } from "@/lib/theme";
import { PAYOUT_LABELS, payoutSchema } from "@/lib/validation/payout";

/** The payout number form, with the website's fields and rules. */
export default function Payout() {
  const wallet = useQuery(api.wallet.getMine);
  const setPayout = useMutation(api.wallet.setPayout);
  const router = useRouter();
  const [chosen, setChosen] = useState<PayoutMethod | null>(null);
  const [number, setNumber] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const method = chosen ?? wallet?.payout?.method ?? "bkash";

  async function save() {
    setError(null);
    const parsed = payoutSchema.safeParse({ method, number });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? "Check the number.");
      return;
    }
    setFieldError(null);
    setBusy(true);
    try {
      await setPayout(parsed.data);
      setNumber("");
      router.back();
    } catch (caught) {
      console.error(caught);
      setError(caught instanceof ConvexError ? String(caught.data) : "Could not save your payout number.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <Text style={styles.backText}>‹ Earnings</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>
          Payout number
        </Text>
        {wallet?.payout ? (
          <Text style={styles.body}>
            Now: {PAYOUT_LABELS[wallet.payout.method]} <Text style={styles.strong}>{wallet.payout.maskedNumber}</Text>
          </Text>
        ) : null}

        <Text style={styles.strong}>Service</Text>
        <View accessibilityRole="radiogroup" style={styles.choices}>
          {PAYOUT_METHODS.map((item) => (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: method === item }}
              key={item}
              onPress={() => setChosen(item)}
              style={({ pressed }) => [styles.choice, method === item && styles.choiceOn, pressed && styles.pressed]}
            >
              <Text style={[styles.choiceText, method === item && styles.choiceTextOn]}>{PAYOUT_LABELS[item]}</Text>
            </Pressable>
          ))}
        </View>

        <Text nativeID="payoutNumberLabel" style={styles.strong}>
          Number
        </Text>
        <TextInput
          accessibilityLabelledBy="payoutNumberLabel"
          autoComplete="tel"
          keyboardType="phone-pad"
          onChangeText={(text) => {
            setNumber(text);
            setFieldError(null);
          }}
          placeholder="01712345678"
          placeholderTextColor={colors.muted}
          style={[styles.input, fieldError ? styles.inputError : null]}
          textContentType="telephoneNumber"
          value={number}
        />
        {fieldError ? <Text style={styles.error}>{fieldError}</Text> : null}
        <Text style={styles.meta}>Only the JORA team can see this.</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={() => void save()}
          style={({ pressed }) => [styles.primary, busy && styles.disabled, pressed && styles.pressed]}
        >
          <Text style={styles.primaryText}>{busy ? "Saving…" : "Save number"}</Text>
        </Pressable>
        {error ? (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {error}
          </Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: spacing.gutter, gap: 12 },
  back: { minHeight: spacing.tap, justifyContent: "center", alignSelf: "flex-start" },
  backText: { ...type.button, color: colors.primary },
  title: { ...type.h1, color: colors.ink },
  body: { ...type.body, color: colors.ink },
  strong: { ...type.body, fontWeight: "600", fontFamily: fonts.semibold, color: colors.ink },
  meta: { ...type.label, color: colors.inkSoft },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: {
    minHeight: spacing.cta,
    paddingHorizontal: 18,
    justifyContent: "center",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.field,
    backgroundColor: colors.card,
  },
  choiceOn: { borderColor: colors.primary, borderWidth: 2, backgroundColor: colors.primarySoft },
  choiceText: { ...type.body, color: colors.ink },
  choiceTextOn: { fontWeight: "600", fontFamily: fonts.semibold },
  input: {
    ...type.body,
    minHeight: spacing.tap,
    borderColor: colors.field,
    borderWidth: 1,
    borderRadius: radius.control,
    paddingHorizontal: 12,
    color: colors.ink,
    backgroundColor: colors.card,
  },
  inputError: { borderColor: "#B3261E" },
  primary: {
    minHeight: spacing.cta,
    borderRadius: radius.control,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  primaryText: { ...type.button, color: colors.card },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
  error: { ...type.label, color: "#B3261E" },
});
