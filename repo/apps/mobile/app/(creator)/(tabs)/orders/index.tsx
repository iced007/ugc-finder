import { api } from "@jora/backend/convex/_generated/api";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from "react-native";

import { LargeTitleScreen } from "@/components/LargeTitleScreen";
import { OrderRow, RowGroup, shortStatus } from "@/components/OrderRow";
import { closedLabel, formatDate, SIMULATED_PAYMENT_NOTE, STATUS_TONES, timeLeft } from "@/lib/orderText";
import { colors, fonts, radius, type } from "@/lib/theme";

type Order = NonNullable<FunctionReturnType<typeof api.orders.listForCreator>>[number];
type Segment = "active" | "done";

/** The date an open order turns on, as on the website. */
function dateText(order: Order) {
  if (order.postedAt !== null) return `Posted ${formatDate(order.postedAt)}`;
  // Price offers are answered on the website only (NP.5).
  if (order.status === "offered") return "Answer this offer on jora.bd";
  if (order.status === "awaiting_payment") {
    return order.agreedAt !== undefined
      ? "Price agreed. Work starts once the brand pays."
      : "You can accept or decline once the brand has paid.";
  }
  if (order.orderType === "deliver_to_brand") return `Due ${formatDate(order.deadline)}`;
  const postBy = order.status === "draft_approved" ? order.stepDueAt : undefined;
  return `Post by ${formatDate(postBy ?? order.deadline)}`;
}

export default function Orders() {
  const orders = useQuery(api.orders.listForCreator);
  const router = useRouter();
  const [segment, setSegment] = useState<Segment>("active");
  const [now, setNow] = useState(() => Date.now());
  const [refreshing, setRefreshing] = useState(false);

  // The countdown moves on its own; Convex keeps the list itself live.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  function refresh() {
    // The list is a live query, so a pull only redraws the countdowns.
    setRefreshing(true);
    setNow(Date.now());
    setTimeout(() => setRefreshing(false), 400);
  }

  if (orders === undefined || orders === null) {
    return (
      <LargeTitleScreen title="Orders">
        {orders === undefined ? (
          <ActivityIndicator accessibilityLabel="Loading orders" color={colors.primary} />
        ) : (
          <Text style={styles.note}>Please sign in as a creator to see orders.</Text>
        )}
      </LargeTitleScreen>
    );
  }

  // Orders waiting for an answer come first; their countdown is the second line.
  const active = [
    ...orders.filter((o) => o.status === "paid_in_escrow"),
    ...orders.filter((o) => o.open && o.status !== "paid_in_escrow"),
  ];
  const done = orders.filter((o) => !o.open);
  const list = segment === "active" ? active : done;

  function row(item: Order, index: number) {
    const answer = item.status === "paid_in_escrow";
    const left = answer && item.acceptDeadline !== undefined ? timeLeft(item.acceptDeadline, now) : null;
    const when = answer
      ? left === null
        ? "The time to accept has run out"
        : `${left} left to accept`
      : item.open
        ? dateText(item)
        : formatDate(item.closed?.at ?? item.deadline);
    const status = item.open
      ? shortStatus(item.status, answer)
      : { label: closedLabel(item.status, item.closed?.by), tone: STATUS_TONES[item.status] };

    return (
      <OrderRow
        amount={item.price}
        brand={item.businessName}
        key={item._id}
        last={index === list.length - 1}
        onPress={() => router.push({ pathname: "/orders/[orderId]", params: { orderId: item._id } })}
        status={status}
        urgent={answer && left !== null}
        what={`${item.isCampaign ? "Campaign · " : ""}${item.title} · ${when}`}
      />
    );
  }

  return (
    <LargeTitleScreen onRefresh={refresh} refreshing={refreshing} title="Orders">
      <SegmentedControl onChange={setSegment} value={segment} />
      {list.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{segment === "active" ? "No open orders" : "No finished orders yet"}</Text>
        </View>
      ) : (
        <RowGroup>{list.map(row)}</RowGroup>
      )}
      {orders.length > 0 ? <Text style={styles.note}>{SIMULATED_PAYMENT_NOTE}</Text> : null}
    </LargeTitleScreen>
  );
}

const SEGMENTS: { value: Segment; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "done", label: "Done" },
];

/** Two options with a white thumb that slides, like the iOS segmented control. */
function SegmentedControl({ value, onChange }: { value: Segment; onChange: (value: Segment) => void }) {
  const [width, setWidth] = useState(0);
  const [x] = useState(() => new Animated.Value(0));
  const index = SEGMENTS.findIndex((segment) => segment.value === value);
  const thumb = width > 0 ? (width - 4) / SEGMENTS.length : 0;

  useEffect(() => {
    Animated.spring(x, { toValue: index * thumb, useNativeDriver: true, speed: 20, bounciness: 4 }).start();
  }, [index, thumb, x]);

  return (
    <View accessibilityRole="tablist" onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={styles.segments}>
      {thumb > 0 ? <Animated.View style={[styles.thumb, { width: thumb, transform: [{ translateX: x }] }]} /> : null}
      {SEGMENTS.map((segment) => (
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: segment.value === value }}
          key={segment.value}
          onPress={() => onChange(segment.value)}
          style={styles.segment}
        >
          <Text style={styles.segmentText}>{segment.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  segments: { flexDirection: "row", padding: 2, borderRadius: 10, backgroundColor: colors.segment },
  thumb: {
    position: "absolute",
    top: 2,
    bottom: 2,
    left: 2,
    borderRadius: 8,
    backgroundColor: colors.card,
    shadowColor: colors.ink,
    shadowOpacity: 0.15,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  segment: { flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center" },
  segmentText: { ...type.label, fontWeight: "600", fontFamily: fonts.semibold, color: colors.ink },
  empty: {
    padding: 32,
    alignItems: "center",
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.card,
  },
  emptyText: { ...type.label, color: colors.inkSoft, textAlign: "center" },
  note: { ...type.caption, color: colors.muted },
});
