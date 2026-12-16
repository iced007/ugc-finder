import { api } from "@jora/backend/convex/_generated/api";
import { useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { LargeTitleScreen } from "@/components/LargeTitleScreen";
import { RowGroup } from "@/components/OrderRow";
import { colors, fonts, radius, spacing, type } from "@/lib/theme";

/** Up to two capital letters from the brand name, for the avatar. */
function initials(name: string) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]);
  return letters.join("").toUpperCase() || "?";
}

/** Every order has its notes with the brand (5.9); each order is one chat here. */
export default function Chat() {
  const router = useRouter();
  const orders = useQuery(api.orders.listForCreator);

  if (orders === undefined || orders === null) {
    return (
      <LargeTitleScreen title="Chat">
        {orders === undefined ? <ActivityIndicator accessibilityLabel="Loading chats" color={colors.primary} /> : null}
      </LargeTitleScreen>
    );
  }

  // Open orders first; draft and price-offer orders have no notes yet.
  const threads = [...orders.filter((o) => o.open), ...orders.filter((o) => !o.open)].filter(
    (o) => o.status !== "draft" && o.status !== "offered",
  );

  return (
    <LargeTitleScreen title="Chat">
      {threads.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.meta}>Your notes with brands show here once you have an order.</Text>
        </View>
      ) : (
        <RowGroup>
          {threads.map((order, index) => (
            <Pressable
              accessibilityHint="Opens the notes for this order"
              accessibilityRole="button"
              key={order._id}
              onPress={() => router.push({ pathname: "/chat/[orderId]", params: { orderId: order._id } })}
              style={({ pressed }) => [styles.row, index < threads.length - 1 && styles.line, pressed && styles.pressed]}
            >
              <View style={styles.avatar}>
                <Text allowFontScaling={false} style={styles.avatarText}>{initials(order.businessName)}</Text>
              </View>
              <View style={styles.text}>
                <Text style={styles.name}>{order.businessName}</Text>
                <Text numberOfLines={2} style={styles.meta}>
                  {order.title}
                  {order.open ? "" : " · Closed"}
                </Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))}
        </RowGroup>
      )}
    </LargeTitleScreen>
  );
}

const styles = StyleSheet.create({
  empty: {
    padding: spacing.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  row: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colors.card,
  },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line },
  pressed: { backgroundColor: colors.sand },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primarySoft,
  },
  avatarText: { ...type.label, fontWeight: "600", fontFamily: fonts.semibold, color: colors.primary },
  text: { flex: 1, gap: 2 },
  name: { ...type.body, lineHeight: 22, fontWeight: "600", fontFamily: fonts.semibold, color: colors.ink },
  meta: { fontSize: 14, lineHeight: 20, fontFamily: fonts.regular, color: colors.inkSoft },
  chevron: { fontSize: 22, lineHeight: 26, fontFamily: fonts.regular, color: colors.muted },
});
