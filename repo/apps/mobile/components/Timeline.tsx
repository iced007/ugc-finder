import type { api } from "@jora/backend/convex/_generated/api";
import type { FunctionReturnType } from "convex/server";
import { StyleSheet, Text, View } from "react-native";

import { formatTaka } from "@/components/Money";
import { actorLabel, formatDateTime, SIMULATED_PAYMENT_NOTE, STATUS_LABELS } from "@/lib/orderText";
import { colors, fonts, radius, spacing, type } from "@/lib/theme";

type Data = NonNullable<FunctionReturnType<typeof api.orders.getTimeline>>;

/** Status history, oldest first, and the money totals of one order. */
export function Timeline({ data }: { data: Data }) {
  const { money } = data;
  const rows: [string, number][] = [
    ["Held by JORA", money.held],
    ["Paid to you", money.released],
    ["Platform fee", money.fees],
    ["Refunded to the brand", money.refunded],
    ["On hold for this order", money.remaining],
  ];

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>
          Timeline
        </Text>
        <View style={styles.event}>
          <View style={[styles.dot, styles.dotDone]} />
          <View style={styles.eventText}>
            <Text style={styles.label}>Order created</Text>
            <Text style={styles.meta}>{formatDateTime(data._creationTime)}</Text>
          </View>
        </View>
        {data.events.map((event, index) => (
          <View key={index} style={styles.event}>
            <View style={[styles.dot, styles.dotDone, index === data.events.length - 1 && styles.dotNow]} />
            <View style={styles.eventText}>
              <Text style={styles.label}>{STATUS_LABELS[event.to]}</Text>
              <Text style={styles.meta}>
                {formatDateTime(event.createdAt)} · {actorLabel(event.actor)}
              </Text>
            </View>
          </View>
        ))}
      </View>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>
          Money
        </Text>
        {rows.map(([label, amount]) => (
          <View key={label} style={styles.moneyRow}>
            <Text style={styles.meta}>{label}</Text>
            <Text style={styles.amount}>{formatTaka(amount)}</Text>
          </View>
        ))}
        <Text style={styles.note}>{SIMULATED_PAYMENT_NOTE}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.card,
    gap: 10,
  },
  heading: { ...type.h3, color: colors.ink },
  event: { flexDirection: "row", gap: 12 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.line, marginTop: 8 },
  // Done order steps use the thread red from the design; the latest step is larger.
  dotDone: { backgroundColor: colors.thread },
  dotNow: { width: 14, height: 14, borderRadius: 7, marginTop: 6, marginLeft: -2, marginRight: -2 },
  eventText: { flex: 1 },
  label: { ...type.body, fontWeight: "600", fontFamily: fonts.semibold, color: colors.ink },
  meta: { ...type.label, color: colors.inkSoft },
  moneyRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  amount: { ...type.label, fontWeight: "700", fontFamily: fonts.bold, color: colors.ink },
  note: { ...type.caption, color: colors.muted },
});
