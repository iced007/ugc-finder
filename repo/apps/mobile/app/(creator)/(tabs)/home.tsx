import { useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { api } from "@jora/backend/convex/_generated/api";
import type { Id } from "@jora/backend/convex/_generated/dataModel";
import { LargeTitleScreen } from "@/components/LargeTitleScreen";
import { formatTaka } from "@/components/Money";
import { OrderRow, RowGroup, shortStatus } from "@/components/OrderRow";
import { formatDate, STATUS_LABELS, TONE_COLORS } from "@/lib/orderText";
import { colors, fonts, radius, spacing, type } from "@/lib/theme";

type Step = { title: string; done: boolean; action: string; onPress: () => void };

/** A greeting for the phone's local time. */
function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function Home() {
  const router = useRouter();
  const me = useQuery(api.users.me);
  const profile = useQuery(api.creatorProfiles.getMine);
  const home = useQuery(api.dashboard.creatorHome);
  const earnings = useQuery(api.earnings.getMine);
  const status = useQuery(api.users.profileStatus);

  const firstName = profile?.displayName.split(/\s+/)[0] || me?.username;
  const subtitle = `${greeting(new Date().getHours())}${firstName ? `, ${firstName}` : ""}`;

  if (home === undefined || me === undefined) {
    return (
      <LargeTitleScreen subtitle={subtitle} title="Home">
        <ActivityIndicator accessibilityLabel="Loading" color={colors.primary} />
      </LargeTitleScreen>
    );
  }

  const openOrder = (orderId: Id<"orders">) =>
    router.push({ pathname: "/orders/[orderId]", params: { orderId } });

  const setup = home?.setup;
  const steps: Step[] = setup
    ? [
        {
          title: "Complete your profile",
          done: setup.profileSaved,
          action: "Complete profile",
          onPress: () => router.push("/profile"),
        },
        {
          title: "Add a sample video",
          done: setup.hasSample,
          action: "Add a sample",
          onPress: () => router.push("/samples"),
        },
        {
          title: "Wait for review",
          done: setup.approved,
          action: "See your profile",
          onPress: () => router.push("/profile"),
        },
      ]
    : [];
  const nextStep = steps.find((step) => !step.done);
  const needs = home?.needsYou ?? [];
  const first = needs[0];
  const open = [...needs, ...(home?.waiting ?? [])];

  return (
    <LargeTitleScreen subtitle={subtitle} title="Home">
      {status?.status === "pending_review" ? (
        <Pill label="Please wait to be verified" tone="attention" />
      ) : null}

      {first ? (
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.cardLabel}>Needs you</Text>
            <Pill label="Waiting on you" tone="attention" />
          </View>
          <Text style={styles.cardTitle}>
            {first.title} for {first.otherName}
          </Text>
          <Text style={styles.cardText}>
            {STATUS_LABELS[first.status]}.{first.deadline !== null ? ` Due ${formatDate(first.deadline)}.` : ""}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => openOrder(first.orderId)}
            style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
          >
            <Text style={styles.primaryText}>{first.label}</Text>
          </Pressable>
          {needs.length > 1 ? (
            <Text style={styles.cardText}>
              {needs.length - 1} more {needs.length === 2 ? "order needs" : "orders need"} you in Orders.
            </Text>
          ) : null}
        </View>
      ) : null}

      {nextStep ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Finish your profile</Text>
          <Text style={styles.cardText}>
            {steps.filter((step) => step.done).length} of {steps.length} steps done.
          </Text>
          {steps.map((step) => (
            <View key={step.title} style={styles.step}>
              <Text accessibilityLabel={step.done ? "Done" : "Not done"} style={styles.stepMark}>
                {step.done ? "✓" : "○"}
              </Text>
              <Text style={styles.stepText}>{step.title}</Text>
            </View>
          ))}
          <Pressable
            accessibilityRole="button"
            onPress={nextStep.onPress}
            style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
          >
            <Text style={styles.primaryText}>{nextStep.action}</Text>
          </Pressable>
        </View>
      ) : null}

      {earnings ? (
        <Pressable
          accessibilityHint="Opens Earnings"
          accessibilityRole="button"
          onPress={() => router.push("/earnings")}
          style={({ pressed }) => [styles.card, styles.held, pressed && styles.pressed]}
        >
          <Text style={styles.cardLabel}>Held for you</Text>
          <Text style={styles.money}>{formatTaka(earnings.pending)}</Text>
          <Text style={styles.cardText}>
            {earnings.paid > 0
              ? `${formatTaka(earnings.paid)} paid to you so far`
              : earnings.pending > 0
                ? "Paid to you in parts after you post"
                : "Money a brand pays for your work waits here until it is paid to you"}
          </Text>
        </Pressable>
      ) : null}

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          Orders
        </Text>
        {open.length === 0 ? (
          <View style={[styles.card, styles.empty]}>
            <Text style={styles.cardText}>No open orders. Briefs from brands are in the Briefs tab.</Text>
          </View>
        ) : (
          <RowGroup>
            {open.map((item, index) => (
              <OrderRow
                avatar
                brand={item.otherName}
                key={item.orderId}
                last={index === open.length - 1}
                onPress={() => openOrder(item.orderId)}
                status={shortStatus(item.status, item.label !== null)}
                what={item.deadline !== null ? `${item.title} · ${formatDate(item.deadline)}` : item.title}
              />
            ))}
          </RowGroup>
        )}
      </View>
    </LargeTitleScreen>
  );
}

function Pill({ label, tone }: { label: string; tone: keyof typeof TONE_COLORS }) {
  const { bg, fg } = TONE_COLORS[tone];
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.pillText, { color: fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 8,
    padding: spacing.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  cardHead: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  cardLabel: { fontSize: 13, lineHeight: 18, fontWeight: "500", fontFamily: fonts.medium, color: colors.inkSoft },
  cardTitle: { ...type.h3, color: colors.ink },
  cardText: { fontSize: 14, lineHeight: 20, fontFamily: fonts.regular, color: colors.inkSoft },
  held: { gap: 4 },
  money: {
    fontSize: 34,
    lineHeight: 41,
    fontWeight: "800",
    fontFamily: fonts.bold,
    color: colors.primary,
    fontVariant: ["tabular-nums"],
  },
  pill: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  pillText: { ...type.caption, fontWeight: "600", fontFamily: fonts.semibold },
  step: { flexDirection: "row", gap: 8, alignItems: "center", minHeight: 32 },
  stepMark: { ...type.body, color: colors.primary, width: 20 },
  stepText: { ...type.body, flex: 1, color: colors.ink },
  primary: {
    minHeight: spacing.cta,
    marginTop: 4,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.button,
    backgroundColor: colors.primaryFill,
  },
  primaryText: { ...type.button, color: "#fff", textAlign: "center" },
  pressed: { transform: [{ scale: 0.97 }] },
  section: { gap: 8 },
  sectionTitle: { ...type.h3, color: colors.ink, marginHorizontal: 4 },
  empty: { alignItems: "center" },
});
