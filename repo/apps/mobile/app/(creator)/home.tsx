import { useAuth } from "@clerk/expo";
import { useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "@jora/backend/convex/_generated/api";
import { colors, radius, spacing, type } from "@/lib/theme";

type Step = { title: string; text: string; done: boolean; action: string; onPress: () => void };

export default function Home() {
  const { signOut } = useAuth();
  const router = useRouter();
  const me = useQuery(api.users.me);
  const home = useQuery(api.dashboard.creatorHome);
  const status = useQuery(api.users.profileStatus);

  if (home === undefined || me === undefined) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator color={colors.primary} accessibilityLabel="Loading" />
      </SafeAreaView>
    );
  }

  const needs = home?.needsYou.length ?? 0;
  const setup = home?.setup;
  const steps: Step[] = setup
    ? [
        {
          title: "Complete your profile",
          text: "Your bio, categories, price and social accounts.",
          done: setup.profileSaved,
          action: "Complete profile",
          onPress: () => router.push("/profile"),
        },
        {
          title: "Add a sample video",
          text: "Show brands what you can make.",
          done: setup.hasSample,
          action: "Add a sample",
          onPress: () => router.push("/samples"),
        },
        {
          title: "Wait for review",
          text: "We check your profile before brands can see it.",
          done: setup.approved,
          action: "See your profile",
          onPress: () => router.push("/profile"),
        },
      ]
    : [];
  const next = steps.find((step) => !step.done);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          {me?.username ? `Hi, ${me.username}` : "Home"}
        </Text>
        {status?.status === "pending_review" ? (
          <View style={styles.pill}>
            <Text style={styles.pillText}>Please wait to be verified</Text>
          </View>
        ) : status?.status === "complete" ? (
          <View style={styles.pill}>
            <Text style={styles.pillText}>Approved</Text>
          </View>
        ) : null}

        {home ? (
          <>
            <Text style={styles.lead}>
              {needs === 0
                ? "Nothing needs you right now"
                : `${needs} ${needs === 1 ? "order needs" : "orders need"} you`}
            </Text>
            <View style={styles.stats}>
              <Stat label="Needs you" value={needs} />
              <Stat label="Waiting" value={home.waiting.length} />
              <Stat label="Finished" value={home.finished} />
            </View>
          </>
        ) : null}

        {next ? (
          <View style={styles.card}>
            <Text style={styles.h3}>Finish your profile</Text>
            <Text style={styles.body}>
              {steps.filter((s) => s.done).length} of {steps.length} steps done.
            </Text>
            {steps.map((step) => (
              <View key={step.title} style={styles.step}>
                <Text style={styles.stepMark} accessibilityLabel={step.done ? "Done" : "Not done"}>
                  {step.done ? "✓" : "○"}
                </Text>
                <Text style={[styles.body, styles.stepText]}>{step.title}</Text>
              </View>
            ))}
            <Pressable style={styles.primary} onPress={next.onPress} accessibilityRole="button">
              <Text style={styles.primaryText}>{next.action}</Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable style={styles.row} onPress={() => signOut()} accessibilityRole="button">
          <Text style={styles.rowText}>Sign out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.canvas },
  content: { padding: spacing.gutter, gap: 16 },
  title: { ...type.h1, color: colors.ink },
  lead: { ...type.lead, color: colors.inkSoft },
  pill: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
  },
  pillText: { ...type.caption, color: colors.primary, fontWeight: "600" },
  stats: { flexDirection: "row", gap: 12 },
  stat: {
    flex: 1,
    padding: spacing.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  statValue: { ...type.h2, color: colors.ink, fontVariant: ["tabular-nums"] },
  statLabel: { ...type.label, color: colors.inkSoft },
  card: {
    gap: 8,
    padding: spacing.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  h3: { ...type.h3, color: colors.ink },
  body: { ...type.body, color: colors.ink },
  step: { flexDirection: "row", gap: 8, alignItems: "center", minHeight: 32 },
  stepMark: { ...type.body, color: colors.primary, width: 20 },
  stepText: { flex: 1 },
  primary: {
    minHeight: spacing.cta,
    marginTop: 8,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.control,
    backgroundColor: colors.primary,
  },
  primaryText: { ...type.button, color: "#fff" },
  row: {
    minHeight: spacing.tap,
    justifyContent: "center",
    paddingHorizontal: spacing.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  rowText: { ...type.body, color: colors.ink },
});
