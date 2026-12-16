import { api } from "@jora/backend/convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { formatTaka } from "@/lib/money";
import { PAYOUT_LABELS } from "@/lib/validation/payout";
import { formatDate, SIMULATED_PAYMENT_NOTE, TONE_COLORS, type Tone } from "@/lib/orderText";
import { colors, fonts, radius, spacing, type } from "@/lib/theme";

type EarningRow = NonNullable<FunctionReturnType<typeof api.earnings.getMine>>["orders"][number];

const NO_PAYOUT_MESSAGE = "Add a bKash, Nagad or Rocket number before withdrawing.";

const WITHDRAWAL_STATUS: Record<"requested" | "paid" | "rejected", { label: string; tone: Tone }> = {
  requested: { label: "Requested", tone: "progress" },
  paid: { label: "Paid", tone: "done" },
  rejected: { label: "Rejected", tone: "stopped" },
};

/** When the pending part of an order is paid, as on the website. */
function whenPaid(order: EarningRow) {
  if (order.isCampaign) return "Paid day by day while your post is up";
  if (order.next?.part === "final") return `${formatDate(order.next.at)}, when the live period ends`;
  if (order.next?.part === "upfront") {
    return `First part ${formatTaka(order.next.amount)} on ${formatDate(order.next.at)}, after the report window`;
  }
  if (["posted", "live_period", "disputed"].includes(order.status)) return "Paused while JORA checks a problem";
  if (order.orderType === "deliver_to_brand") return "After your video is approved";
  return "In two parts, after you post and the live period ends";
}

function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

function Chip({ label, tone }: { label: string; tone: Tone }) {
  return (
    <View style={[styles.chip, { backgroundColor: TONE_COLORS[tone].bg }]}>
      <Text style={[styles.chipText, { color: TONE_COLORS[tone].fg }]}>{label}</Text>
    </View>
  );
}

export default function Earnings() {
  const earnings = useQuery(api.earnings.getMine);
  const wallet = useQuery(api.wallet.getMine);
  const withdraw = useMutation(api.wallet.withdraw);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (earnings === undefined || wallet === undefined || earnings === null || wallet === null) {
    return (
      <SafeAreaView edges={["left", "right"]} style={[styles.screen, styles.padded]}>
        <Text accessibilityRole="header" style={styles.title}>
          Earnings
        </Text>
        {earnings === undefined || wallet === undefined ? (
          <ActivityIndicator accessibilityLabel="Loading earnings" color={colors.primary} />
        ) : (
          <Text style={styles.lead}>Please sign in as a creator to see earnings.</Text>
        )}
      </SafeAreaView>
    );
  }

  const hasOpen = wallet.withdrawals.some((row) => row.status === "requested");
  const showWithdraw = wallet.canWithdraw && wallet.payout !== null && !hasOpen;
  const stillToCome = earnings.orders.filter((order) => order.pending > 0);
  const paidOrders = earnings.orders.filter((order) => order.paid > 0);
  const openOrder = (orderId: string) =>
    router.push({ pathname: "/orders/[orderId]", params: { orderId } });

  function confirmWithdraw() {
    Alert.alert(
      "Withdraw your balance?",
      `Ask JORA to send ${formatTaka(wallet!.balance)} to your payout number?`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Withdraw", onPress: () => void runWithdraw() },
      ],
    );
  }

  async function runWithdraw() {
    setBusy(true);
    setError(null);
    try {
      await withdraw();
    } catch (caught) {
      console.error(caught);
      setError(caught instanceof ConvexError ? String(caught.data) : "Could not withdraw. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView edges={["left", "right"]} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          Earnings
        </Text>

        <Card>
          <Text style={styles.label}>Paid to you, ready to withdraw</Text>
          <Text style={[styles.total, { color: "#1E6B3A" }]}>{formatTaka(wallet.balance)}</Text>
          {showWithdraw ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={confirmWithdraw}
              style={({ pressed }) => [styles.primary, busy && styles.disabled, pressed && styles.pressed]}
            >
              <Text style={styles.primaryText}>{busy ? "Withdrawing…" : `Withdraw ${formatTaka(wallet.balance)}`}</Text>
            </Pressable>
          ) : null}
          {wallet.payout !== null ? (
            <Text style={styles.meta}>
              To your {PAYOUT_LABELS[wallet.payout.method]} number. You can withdraw from {formatTaka(wallet.minimum)}.
            </Text>
          ) : null}
          {hasOpen ? (
            <Text accessibilityLiveRegion="polite" style={styles.meta}>
              You have a payout on the way. Requested. We send it to your{" "}
              {wallet.payout ? PAYOUT_LABELS[wallet.payout.method] : "number"} within {wallet.payoutDueDays} days.
            </Text>
          ) : null}
          {!hasOpen && !wallet.canWithdraw ? (
            <Text style={styles.meta}>
              {wallet.payout === null ? `You can withdraw from ${formatTaka(wallet.minimum)}. ` : ""}
              {formatTaka(wallet.toGo)} to go.
            </Text>
          ) : null}
          {wallet.payout === null ? <Text style={styles.meta}>{NO_PAYOUT_MESSAGE}</Text> : null}
          {error ? (
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              {error}
            </Text>
          ) : null}
        </Card>

        <Card>
          <Text style={styles.label}>Still to come</Text>
          <Text style={styles.total}>{formatTaka(earnings.pending)}</Text>
          {stillToCome.length === 0 ? <Text style={styles.meta}>Nothing is waiting to be paid.</Text> : null}
          {stillToCome.map((order) => (
            <Pressable
              accessibilityHint="Opens the order"
              accessibilityRole="button"
              key={order._id}
              onPress={() => openOrder(order._id)}
              style={({ pressed }) => [styles.line, pressed && styles.pressed]}
            >
              <View style={styles.lineText}>
                <Text style={styles.strong}>
                  {order.businessName}
                  {order.paid > 0 && !order.isCampaign ? " · the rest" : ""}
                </Text>
                <Text style={styles.meta}>{whenPaid(order)}</Text>
              </View>
              <Text style={styles.amount}>
                {order.isCampaign ? "up to " : ""}
                {formatTaka(order.pending)}
              </Text>
            </Pressable>
          ))}
        </Card>

        <Card>
          <Text style={styles.label}>Paid to you so far</Text>
          <Text style={styles.total}>{formatTaka(earnings.paid)}</Text>
          {paidOrders.map((order) => (
            <Pressable
              accessibilityHint="Opens the order"
              accessibilityRole="button"
              key={order._id}
              onPress={() => openOrder(order._id)}
              style={({ pressed }) => [styles.line, pressed && styles.pressed]}
            >
              <View style={styles.lineText}>
                <Text style={styles.strong}>{order.businessName}</Text>
                <Text numberOfLines={1} style={styles.meta}>
                  {order.title}
                </Text>
              </View>
              <Text style={styles.amount}>{formatTaka(order.paid)}</Text>
            </Pressable>
          ))}
        </Card>

        {wallet.withdrawals.length > 0 ? (
          <Card>
            <Text accessibilityRole="header" style={styles.heading}>
              Withdrawals
            </Text>
            {wallet.withdrawals.map((row) => (
              <View key={row._id} style={styles.withdrawal}>
                <View style={styles.line}>
                  <Text style={styles.meta}>{formatDate(row.createdAt)}</Text>
                  <View style={styles.lineEnd}>
                    <Text style={styles.amount}>{formatTaka(row.amount)}</Text>
                    <Chip {...WITHDRAWAL_STATUS[row.status]} />
                  </View>
                </View>
                {row.reference ? (
                  <Text selectable style={styles.meta}>
                    Transaction ID <Text style={styles.strong}>{row.reference}</Text>
                  </Text>
                ) : null}
                {row.rejectNote ? <Text style={styles.meta}>{row.rejectNote}</Text> : null}
              </View>
            ))}
          </Card>
        ) : null}

        <Card>
          <Text accessibilityRole="header" style={styles.heading}>
            Payout number
          </Text>
          {wallet.payout !== null ? (
            <Text style={styles.body}>
              {PAYOUT_LABELS[wallet.payout.method]} <Text style={styles.strong}>{wallet.payout.maskedNumber}</Text>
            </Text>
          ) : null}
          {wallet.hasProfile ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/payout")}
              style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryText}>{wallet.payout === null ? "Add payout number" : "Change number"}</Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/profile")}
              style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryText}>Save your profile first</Text>
            </Pressable>
          )}
        </Card>

        <Text style={styles.note}>{SIMULATED_PAYMENT_NOTE}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  padded: { padding: spacing.gutter, gap: 12 },
  content: { padding: spacing.gutter, gap: 12, paddingBottom: 40 },
  title: { ...type.h1, color: colors.ink },
  heading: { ...type.h3, color: colors.ink },
  lead: { ...type.body, color: colors.inkSoft },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.card,
    gap: 10,
  },
  label: { ...type.label, color: colors.inkSoft },
  // Money is Inter with tabular figures (brand.md); 700 is the heaviest Inter loaded.
  total: { fontSize: 34, lineHeight: 40, fontWeight: "800", fontFamily: fonts.bold, color: colors.ink },
  meta: { ...type.label, color: colors.inkSoft },
  body: { ...type.body, color: colors.ink },
  strong: { ...type.body, fontWeight: "600", fontFamily: fonts.semibold, color: colors.ink },
  amount: { ...type.body, fontWeight: "600", fontFamily: fonts.semibold, color: colors.ink },
  line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: spacing.tap },
  lineText: { flex: 1 },
  lineEnd: { flexDirection: "row", alignItems: "center", gap: 8 },
  withdrawal: { gap: 2 },
  chip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 },
  chipText: { ...type.caption },
  primary: {
    minHeight: spacing.cta,
    borderRadius: radius.control,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  primaryText: { ...type.button, color: colors.card },
  secondary: {
    minHeight: spacing.tap,
    borderRadius: radius.control,
    borderColor: colors.line,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  secondaryText: { ...type.button, color: colors.primary },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
  error: { ...type.label, color: "#B3261E" },
  note: { ...type.caption, color: colors.muted },
});
