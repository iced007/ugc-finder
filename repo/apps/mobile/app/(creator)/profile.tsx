import { useMutation, useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform as RNPlatform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "@jora/backend/convex/_generated/api";
import {
  MAX_SOCIAL_ACCOUNTS,
  PRICE_MAX_TAKA,
  PRICE_MIN_TAKA,
  SHIPPING_ADDRESS_MAX_CHARS,
} from "@jora/backend/convex/lib/config";
import { CATEGORIES, PLATFORMS, type Category, type Platform } from "@jora/backend/convex/lib/validation";
import { Field } from "@/components/Field";
import { ProfilePhoto } from "@/components/ProfilePhoto";
import { colors, fonts, radius, spacing, type } from "@/lib/theme";
import {
  PAY_MODEL_CHOICES,
  PLATFORM_LABELS,
  PREFERRED_PAY_MODELS,
  creatorProfileSchema,
  type PreferredPayModel,
} from "@/lib/validation/creatorProfile";

type Account = { platform: Platform; pageUrl: string; followerCount: string; avgViews: string };
type Errors = Partial<Record<"displayName" | "bio" | "categories" | "pricePerVideo" | "socialAccounts" | "preferredPayModel" | "contactPhone", string>> & {
  accounts: Record<number, string>;
};

// Empty or non-numeric text becomes NaN so Zod reports it; "12.5" stays 12.5 and fails the integer rule.
const toNumber = (value: string) => (value.trim() === "" ? Number.NaN : Number(value));

const newAccount = (used: Account[]): Account => ({
  platform: PLATFORMS.find((p) => !used.some((a) => a.platform === p)) ?? "facebook",
  pageUrl: "",
  followerCount: "",
  avgViews: "",
});

export default function ProfileScreen() {
  const me = useQuery(api.users.me);
  const profile = useQuery(api.creatorProfiles.getMine);

  if (me === undefined || profile === undefined) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator color={colors.primary} accessibilityLabel="Loading" />
      </SafeAreaView>
    );
  }

  return <ProfileForm profile={profile} username={me?.username} />;
}

type Saved = NonNullable<ReturnType<typeof useQuery<typeof api.creatorProfiles.getMine>>>;

function ProfileForm({ profile, username }: { profile: Saved | null; username?: string }) {
  const router = useRouter();
  const upsertMine = useMutation(api.creatorProfiles.upsertMine);

  const [displayName, setDisplayName] = useState(profile?.displayName ?? username ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [categories, setCategories] = useState<Category[]>((profile?.categories ?? []) as Category[]);
  const [price, setPrice] = useState(profile ? String(profile.pricePerVideo) : "");
  const [accounts, setAccounts] = useState<Account[]>(
    (profile?.socialAccounts ?? []).map((a) => ({
      platform: a.platform as Platform,
      pageUrl: a.pageUrl,
      followerCount: String(a.followerCount),
      avgViews: String(a.avgViews),
    })),
  );
  const [payModel, setPayModel] = useState<PreferredPayModel>(profile?.preferredPayModel ?? "either");
  const [phone, setPhone] = useState(profile?.contactPhone ?? "");
  const [address, setAddress] = useState(profile?.shippingAddress ?? "");
  const [errors, setErrors] = useState<Errors>({ accounts: {} });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const updateAccount = (index: number, patch: Partial<Account>) =>
    setAccounts((current) => current.map((a, i) => (i === index ? { ...a, ...patch } : a)));

  function parse() {
    const result = creatorProfileSchema.safeParse({
      displayName,
      bio,
      categories,
      pricePerVideo: toNumber(price),
      socialAccounts: accounts.map((a) => ({
        platform: a.platform,
        pageUrl: a.pageUrl,
        followerCount: toNumber(a.followerCount),
        avgViews: toNumber(a.avgViews),
      })),
      preferredPayModel: payModel,
      contactPhone: phone,
    });
    const next: Errors = { accounts: {} };

    if (result.success) {
      setErrors(next);
      return result.data;
    }

    for (const issue of result.error.issues) {
      const [field, index, sub] = issue.path;
      if (field === "socialAccounts" && typeof index === "number") {
        const label =
          sub === "pageUrl" ? "Page URL" : sub === "followerCount" ? "Followers" : sub === "avgViews" ? "Average views" : "Platform";
        const before = next.accounts[index];
        next.accounts[index] = `${before ? `${before} ` : ""}${label}: ${issue.message}`;
      } else if (
        field === "socialAccounts" ||
        field === "displayName" ||
        field === "bio" ||
        field === "categories" ||
        field === "pricePerVideo" ||
        field === "preferredPayModel" ||
        field === "contactPhone"
      ) {
        next[field] ??= issue.message;
      }
    }
    if (Object.keys(next.accounts).length) next.socialAccounts ??= "Fix the social account details below.";
    setErrors(next);
    return null;
  }

  async function save() {
    setSaved(false);
    setServerError(null);
    const data = parse();
    if (!data) return;

    setSaving(true);
    try {
      // The server trims the address and checks its length.
      await upsertMine({ ...data, shippingAddress: address });
      setSaved(true);
    } catch (error) {
      console.error(error);
      setServerError("We couldn't save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={RNPlatform.OS === "ios" ? "padding" : undefined} style={styles.fill}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable style={styles.back} onPress={() => router.back()} accessibilityRole="button">
            <Text style={styles.backText}>Back</Text>
          </Pressable>
          <Text style={styles.title} accessibilityRole="header">
            Your creator profile
          </Text>
          <Text style={styles.body}>Help brands understand what you make and what it costs to work with you.</Text>

          {profile ? <ProfilePhoto profileId={profile._id} name={profile.displayName} /> : null}

          <Field label="Display name" value={displayName} onChangeText={setDisplayName} error={errors.displayName} />
          <Field label="Bio" value={bio} onChangeText={setBio} multiline error={errors.bio} />

          <View style={styles.group}>
            <Text style={styles.label}>Categories</Text>
            <View style={styles.chips}>
              {CATEGORIES.map((category) => {
                const on = categories.includes(category);
                return (
                  <Pressable
                    key={category}
                    style={[styles.chip, on && styles.chipOn]}
                    onPress={() =>
                      setCategories((cur) => (cur.includes(category) ? cur.filter((c) => c !== category) : [...cur, category]))
                    }
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{category}</Text>
                  </Pressable>
                );
              })}
            </View>
            {errors.categories ? <Text style={styles.error}>{errors.categories}</Text> : null}
          </View>

          <Field
            label="Price per video (taka)"
            value={price}
            onChangeText={setPrice}
            keyboardType="number-pad"
            hint={`Between ${PRICE_MIN_TAKA} and ${PRICE_MAX_TAKA} taka.`}
            error={errors.pricePerVideo}
          />

          <View style={styles.group}>
            <Text style={styles.label}>How do you prefer to be paid on campaigns?</Text>
            <View style={styles.chips}>
              {PREFERRED_PAY_MODELS.map((model) => {
                const on = payModel === model;
                return (
                  <Pressable
                    key={model}
                    style={[styles.chip, on && styles.chipOn]}
                    onPress={() => setPayModel(model)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{PAY_MODEL_CHOICES[model]}</Text>
                  </Pressable>
                );
              })}
            </View>
            {errors.preferredPayModel ? <Text style={styles.error}>{errors.preferredPayModel}</Text> : null}
          </View>

          <Field
            label="Phone (optional)"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            autoComplete="tel"
            placeholder="01712345678"
            hint="Only the JORA team can see this, and brands you ship with."
            error={errors.contactPhone}
          />
          <Field
            label="Shipping address (for products brands send you)"
            value={address}
            onChangeText={setAddress}
            multiline
            maxLength={SHIPPING_ADDRESS_MAX_CHARS}
            autoComplete="street-address"
            hint="Only JORA and brands you ship with can see this."
          />

          <Text style={styles.h2}>Social accounts</Text>
          <Text style={styles.body}>Add at least one, one per platform.</Text>
          {accounts.length === 0 ? <Text style={styles.body}>No social accounts added yet.</Text> : null}
          {accounts.map((account, index) => (
            <View key={index} style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.h3}>Account {index + 1}</Text>
                <Pressable
                  style={styles.remove}
                  onPress={() => setAccounts((cur) => cur.filter((_, i) => i !== index))}
                  accessibilityRole="button"
                >
                  <Text style={styles.removeText}>Remove</Text>
                </Pressable>
              </View>
              <View style={styles.chips}>
                {PLATFORMS.filter((p) => p === account.platform || !accounts.some((o) => o.platform === p)).map((p) => {
                  const on = account.platform === p;
                  return (
                    <Pressable
                      key={p}
                      style={[styles.chip, on && styles.chipOn]}
                      onPress={() => updateAccount(index, { platform: p })}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                    >
                      <Text style={[styles.chipText, on && styles.chipTextOn]}>{PLATFORM_LABELS[p]}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Field
                label="Page URL"
                value={account.pageUrl}
                onChangeText={(pageUrl) => updateAccount(index, { pageUrl })}
                keyboardType="url"
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="https://..."
              />
              <Field
                label="Followers"
                value={account.followerCount}
                onChangeText={(followerCount) => updateAccount(index, { followerCount })}
                keyboardType="number-pad"
              />
              <Field
                label="Average views"
                value={account.avgViews}
                onChangeText={(avgViews) => updateAccount(index, { avgViews })}
                keyboardType="number-pad"
              />
              {errors.accounts[index] ? <Text style={styles.error}>{errors.accounts[index]}</Text> : null}
            </View>
          ))}
          {errors.socialAccounts ? <Text style={styles.error}>{errors.socialAccounts}</Text> : null}
          <Pressable
            style={[styles.secondary, accounts.length >= Math.min(MAX_SOCIAL_ACCOUNTS, PLATFORMS.length) && styles.disabled]}
            disabled={accounts.length >= Math.min(MAX_SOCIAL_ACCOUNTS, PLATFORMS.length)}
            onPress={() => setAccounts((cur) => [...cur, newAccount(cur)])}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryText}>Add account</Text>
          </Pressable>

          {serverError ? <Text style={styles.error}>{serverError}</Text> : null}
          {saved ? <Text style={styles.saved}>Profile saved</Text> : null}
          <Pressable
            style={[styles.primary, saving && styles.disabled]}
            onPress={save}
            disabled={saving}
            accessibilityRole="button"
          >
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Save profile</Text>}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  fill: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.canvas },
  content: { padding: spacing.gutter, gap: 16, paddingBottom: 48 },
  back: { minHeight: spacing.tap, justifyContent: "center", alignSelf: "flex-start" },
  backText: { ...type.button, color: colors.primary },
  title: { ...type.h1, color: colors.ink },
  h2: { ...type.h2, color: colors.ink, marginTop: 8 },
  h3: { ...type.h3, color: colors.ink },
  body: { ...type.body, color: colors.inkSoft },
  label: { ...type.label, color: colors.ink },
  group: { gap: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: spacing.tap,
    paddingHorizontal: 16,
    justifyContent: "center",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  chipOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipText: { ...type.label, color: colors.inkSoft, textTransform: "capitalize" },
  chipTextOn: { color: colors.primary, fontWeight: "600", fontFamily: fonts.semibold },
  card: {
    gap: 12,
    padding: spacing.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  remove: { minHeight: spacing.tap, justifyContent: "center", paddingHorizontal: 8 },
  removeText: { ...type.label, color: "#B3261E", fontWeight: "600", fontFamily: fonts.semibold },
  error: { ...type.label, color: "#B3261E" },
  saved: { ...type.label, color: colors.primary, fontWeight: "600", fontFamily: fonts.semibold },
  primary: {
    minHeight: spacing.cta,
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
  disabled: { opacity: 0.6 },
});
