import { api } from "@jora/backend/convex/_generated/api";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, RefreshControl, SectionList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { OrderRow } from "@/components/OrderRow";
import {
  closedLabel,
  formatDate,
  SIMULATED_PAYMENT_NOTE,
  STATUS_LABELS,
  STATUS_TONES,
  timeLeft,
} from "@/lib/orderText";
import { colors, radius, spacing, type } from "@/lib/theme";

type Order = NonNullable<FunctionReturnType<typeof api.orders.listForCreator>>[number];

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
      <SafeAreaView edges={["top", "left", "right"]} style={[styles.screen, styles.padded]}>
        <Text accessibilityRole="header" style={styles.title}>
          Orders
        </Text>
        {orders === undefined ? (
          <ActivityIndicator accessibilityLabel="Loading orders" color={colors.primary} />
        ) : (
          <Text style={styles.lead}>Please sign in as a creator to see orders.</Text>
        )}
      </SafeAreaView>
    );
  }

  const sections = [
    { title: "Needs your answer", data: orders.filter((o) => o.status === "paid_in_escrow") },
    { title: "In progress", data: orders.filter((o) => o.open && o.status !== "paid_in_escrow") },
    { title: "Finished", data: orders.filter((o) => !o.open) },
  ].filter((section) => section.data.length > 0);

  function renderItem({ item }: { item: Order }) {
    const answer = item.status === "paid_in_escrow";
    const left = answer && item.acceptDeadline !== undefined ? timeLeft(item.acceptDeadline, now) : null;
    const detail = answer
      ? left === null
        ? "The time to accept has run out"
        : `${left} left to accept`
      : item.open
        ? dateText(item)
        : formatDate(item.closed?.at ?? item.deadline);

    return (
      <OrderRow
        brand={item.businessName}
        campaign={item.isCampaign}
        detail={detail}
        onPress={() => router.push({ pathname: "/orders/[orderId]", params: { orderId: item._id } })}
        price={item.price}
        status={{
          label: item.open ? STATUS_LABELS[item.status] : closedLabel(item.status, item.closed?.by),
          tone: STATUS_TONES[item.status],
        }}
        title={item.title}
        urgent={answer && left !== null}
      />
    );
  }

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.screen}>
      <SectionList
        contentContainerStyle={styles.list}
        keyExtractor={(item) => item._id}
        ListEmptyComponent={<Text style={styles.empty}>No orders yet</Text>}
        ListFooterComponent={orders.length > 0 ? <Text style={styles.note}>{SIMULATED_PAYMENT_NOTE}</Text> : undefined}
        ListHeaderComponent={
          <Text accessibilityRole="header" style={styles.title}>
            Orders
          </Text>
        }
        refreshControl={<RefreshControl onRefresh={refresh} refreshing={refreshing} tintColor={colors.primary} />}
        renderItem={renderItem}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              {section.title}
            </Text>
          </View>
        )}
        sections={sections}
        stickySectionHeadersEnabled={false}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  padded: { padding: spacing.gutter, gap: 12 },
  list: { padding: spacing.gutter, gap: 12 },
  title: { ...type.h1, color: colors.ink },
  lead: { ...type.body, color: colors.inkSoft },
  sectionHeader: { paddingTop: 12 },
  sectionTitle: { ...type.h3, color: colors.ink },
  note: { ...type.caption, color: colors.muted, marginTop: 8 },
  empty: {
    ...type.label,
    color: colors.inkSoft,
    textAlign: "center",
    padding: 32,
    marginTop: 12,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.card,
  },
});
