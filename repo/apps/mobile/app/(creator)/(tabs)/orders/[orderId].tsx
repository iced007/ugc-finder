import { api } from "@jora/backend/convex/_generated/api";
import type { Id } from "@jora/backend/convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import {
  ActionSheetIOS,
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { formatTaka } from "@/components/Money";
import { DraftStep } from "@/components/order/DraftStep";
import { PostStep } from "@/components/order/PostStep";
import { ShippingStep } from "@/components/order/ShippingStep";
import { Timeline } from "@/components/Timeline";
import {
  CAMPAIGN_CREATOR_TERMS,
  formatDate,
  formatDateTime,
  nextLine,
  ORDER_TYPE_LABELS,
  PAY_MODEL_LABELS,
  SIMULATED_PAYMENT_NOTE,
  STATUS_TONES,
  TONE_COLORS,
  type OrderStatus,
} from "@/lib/orderText";
import { colors, fonts, radius, spacing, type } from "@/lib/theme";

// Which step shows when, copied from the website's CreatorOrderView.
const SHIPPED_PRODUCTS: string[] = ["keep", "return_required"];
const BEFORE_SHIPMENT: OrderStatus[] = ["draft", "awaiting_payment", "paid_in_escrow"];
// No video yet: the order has not reached in_progress.
const BEFORE_PRODUCTION: OrderStatus[] = [
  ...BEFORE_SHIPMENT,
  "awaiting_shipment",
  "shipped",
  "received",
  "declined",
  "cancelled",
];
const FROM_POSTING: OrderStatus[] = ["draft_approved", "posted", "live_period", "completed", "removed_early"];

function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      {title ? (
        <Text accessibilityRole="header" style={styles.cardTitle}>
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function Button({
  label,
  onPress,
  disabled,
  variant = "primary",
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary";
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === "secondary" && styles.buttonSecondary,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.buttonText, variant === "secondary" && styles.buttonTextSecondary]}>{label}</Text>
    </Pressable>
  );
}

export default function OrderPage() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const router = useRouter();
  const order = useQuery(api.orders.getMine, { orderId });
  // Campaign orders only; null for a direct-hire order.
  const offer = useQuery(api.campaignOrders.getOffer, { orderId });
  const timeline = useQuery(api.orders.getTimeline, { orderId });
  const accept = useMutation(api.orders.accept);
  const decline = useMutation(api.orders.decline);
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (order === undefined) {
    return (
      <View style={styles.center}>
        <ActivityIndicator accessibilityLabel="Loading order" color={colors.primary} />
      </View>
    );
  }

  if (order === null || order.viewer !== "creator") {
    return (
      <View style={styles.center}>
        <Text style={styles.body}>Order not found</Text>
      </View>
    );
  }

  const id = order._id as Id<"orders">;
  const statusLine = nextLine(order.status, order.deliveryDeadline);
  const tone = TONE_COLORS[STATUS_TONES[order.status]];
  const share = order.price - order.platformFee;
  const canAnswer = order.status === "paid_in_escrow";

  async function run(kind: "accept" | "decline") {
    setError(null);
    setBusy(kind);
    try {
      await (kind === "accept" ? accept({ orderId: id }) : decline({ orderId: id }));
      // The Matched moment plays over the order once the creator says yes.
      if (kind === "accept") router.push({ pathname: "/orders/matched/[orderId]", params: { orderId: id } });
    } catch (caught) {
      console.error(caught);
      setError(
        caught instanceof ConvexError
          ? String(caught.data)
          : kind === "accept"
            ? "Could not accept. Check your connection and try again."
            : "Could not decline. Check your connection and try again.",
      );
    } finally {
      setBusy(null);
    }
  }

  function confirmDecline() {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: "Decline this order?",
        message: "The brand gets a full refund.",
        options: ["Yes, decline", "Keep order"],
        destructiveButtonIndex: 0,
        cancelButtonIndex: 1,
      },
      (index) => {
        if (index === 0) void run("decline");
      },
    );
  }

  const offerCard = offer ? (
    <Card title={`Campaign offer: ${offer.campaignTitle}`}>
      <Row label="Pay model" value={PAY_MODEL_LABELS[offer.payModel]} />
      <Row label="Pay days" value={String(offer.terms.payDays)} />
      {offer.terms.fixedPrice !== undefined ? <Row label="Fixed price" value={formatTaka(offer.terms.fixedPrice)} /> : null}
      {offer.terms.bonus !== undefined ? <Row label="Bonus" value={formatTaka(offer.terms.bonus)} /> : null}
      {offer.terms.maxPrice !== undefined ? <Row label="Max price" value={formatTaka(offer.terms.maxPrice)} /> : null}
      {offer.terms.ratePer1k !== undefined ? (
        <Row label="Per 1,000 views" value={formatTaka(offer.terms.ratePer1k)} />
      ) : null}
      {offer.terms.viewTarget !== undefined ? (
        <Row label="View target" value={`${offer.terms.viewTarget.toLocaleString("en-GB")} views`} />
      ) : null}
      <Row label="Maximum earning" value={`${formatTaka(offer.maxEarning)} before the platform fee`} />
      <Text style={styles.terms}>{CAMPAIGN_CREATOR_TERMS}</Text>
    </Card>
  ) : null;

  const needsProfile = error !== null && error.includes("profile");

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      {/* The order opens as a sheet (orders/_layout.tsx): swipe down or Close. */}
      <View style={styles.sheetHead}>
        <View style={styles.grabber} />
        <Pressable
          accessibilityLabel="Close"
          accessibilityRole="button"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.close, pressed && styles.closePressed]}
        >
          <View style={styles.closeCircle}>
            <Text style={styles.closeX}>✕</Text>
          </View>
        </Pressable>
      </View>
      <Card>
        <Text style={styles.meta}>{order.businessName}</Text>
        <Text accessibilityRole="header" style={styles.title}>
          {order.title}
        </Text>
        <View style={[styles.chip, { backgroundColor: tone.bg }]}>
          <Text style={[styles.chipText, { color: tone.fg }]}>{statusLine}</Text>
        </View>
        <Text style={styles.body}>
          You receive <Text style={styles.strong}>{formatTaka(share)}</Text>
        </Text>
      </Card>

      {canAnswer ? offerCard : null}

      {canAnswer ? (
        <Card>
          {order.acceptDeadline !== undefined ? (
            <Text style={styles.strongBody}>Accept by {formatDateTime(order.acceptDeadline)}</Text>
          ) : null}
          <Button
            disabled={busy !== null}
            label={busy === "accept" ? "Accepting…" : "Accept"}
            onPress={() => void run("accept")}
          />
          <Button
            disabled={busy !== null}
            label={busy === "decline" ? "Declining…" : "Decline"}
            onPress={confirmDecline}
            variant="secondary"
          />
          {error ? (
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              {error}
            </Text>
          ) : null}
          {needsProfile ? (
            <Button label="Open my profile" onPress={() => router.push("/profile")} variant="secondary" />
          ) : null}
        </Card>
      ) : (
        <Card>
          <Text style={styles.body}>{statusLine}</Text>
        </Card>
      )}

      {/* Newest phase first, on the same conditions as the website. */}
      {order.orderType !== "deliver_to_brand" && FROM_POSTING.includes(order.status) ? (
        <PostStep orderId={id} status={order.status} />
      ) : null}
      {!BEFORE_PRODUCTION.includes(order.status) ? <DraftStep orderId={id} status={order.status} /> : null}
      {SHIPPED_PRODUCTS.includes(order.productType) && !BEFORE_SHIPMENT.includes(order.status) ? (
        <ShippingStep orderId={id} status={order.status} />
      ) : null}

      {!canAnswer ? offerCard : null}

      <Card title="Brief">
        <Row label="Order type" value={ORDER_TYPE_LABELS[order.orderType]} />
        <Row label="You receive" value={formatTaka(share)} />
        <Row label="Brief deadline" value={formatDate(order.deadline)} />
        {order.deliveryDeadline !== undefined ? (
          <Row label="Draft due" value={formatDateTime(order.deliveryDeadline)} />
        ) : null}
        <Text style={styles.note}>{SIMULATED_PAYMENT_NOTE}</Text>
        {(
          [
            ["Product", order.product],
            ["Goals", order.goals],
            ["Tone", order.tone],
            ["Requirements", order.requirements],
          ] as const
        ).map(([label, text]) => (
          <View key={label} style={styles.section}>
            <Text style={styles.strongBody}>{label}</Text>
            <Text style={styles.meta}>{text}</Text>
          </View>
        ))}
        {order.referenceLinks.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.strongBody}>Reference links</Text>
            {order.referenceLinks.map((link, index) => (
              <Pressable
                accessibilityRole="link"
                key={index}
                onPress={() => void Linking.openURL(link)}
                style={styles.link}
              >
                <Text style={styles.linkText}>{link}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </Card>

      {timeline ? <Timeline data={timeline} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.gutter, paddingTop: 8, gap: 12, paddingBottom: 40 },
  sheetHead: { height: 44, alignItems: "center", justifyContent: "flex-start" },
  grabber: { width: 36, height: 5, borderRadius: 3, backgroundColor: "#C9C4BD" },
  close: { position: "absolute", right: -8, top: 0, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  closePressed: { transform: [{ scale: 0.97 }] },
  closeCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.segment,
  },
  closeX: { fontSize: 13, lineHeight: 16, fontWeight: "700", fontFamily: fonts.bold, color: colors.inkSoft },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.gutter },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.card,
    gap: 10,
  },
  cardTitle: { ...type.h3, color: colors.ink },
  title: { ...type.h2, color: colors.ink },
  meta: { ...type.label, color: colors.inkSoft },
  body: { ...type.body, color: colors.ink },
  strong: { fontWeight: "700", fontFamily: fonts.bold },
  strongBody: { ...type.body, fontWeight: "600", fontFamily: fonts.semibold, color: colors.ink },
  chip: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { ...type.label },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  rowLabel: { ...type.label, color: colors.inkSoft },
  rowValue: { ...type.label, color: colors.ink, flexShrink: 1, textAlign: "right" },
  terms: { ...type.label, color: "#7A5300", backgroundColor: "#FCF1DC", padding: 12, borderRadius: radius.control },
  note: { ...type.caption, color: colors.muted },
  section: { gap: 2 },
  link: { minHeight: spacing.tap, justifyContent: "center" },
  linkText: { ...type.label, color: colors.primary, textDecorationLine: "underline" },
  button: {
    minHeight: spacing.cta,
    borderRadius: radius.control,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  buttonSecondary: { backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1 },
  buttonText: { ...type.button, color: colors.card },
  buttonTextSecondary: { color: colors.primary },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  error: { ...type.label, color: "#B3261E" },
});
