import { api } from "@jora/backend/convex/_generated/api";
import type { Id } from "@jora/backend/convex/_generated/dataModel";
import { COURIERS, TRACKING_STAGES } from "@jora/backend/convex/lib/couriers";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useState } from "react";
import { ActionSheetIOS, ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { formatDateTime, type OrderStatus } from "@/lib/orderText";
import { colors, fonts, radius, spacing, type } from "@/lib/theme";

type Props = { orderId: Id<"orders">; status: OrderStatus };

/** Courier, tracking and stage; the creator confirms the parcel or reports it missing. */
export function ShippingStep({ orderId, status }: Props) {
  const data = useQuery(api.shipments.getForOrder, { orderId });
  const confirmReceived = useMutation(api.shipments.confirmReceived);
  const reportNotReceived = useMutation(api.shipments.reportNotReceived);
  const [busy, setBusy] = useState<"got" | "missing" | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (data === undefined) {
    return (
      <View style={styles.card}>
        <ActivityIndicator accessibilityLabel="Loading shipping" color={colors.primary} />
      </View>
    );
  }

  const shipment = data?.shipment ?? null;

  async function run(kind: "got" | "missing") {
    setError(null);
    setBusy(kind);
    try {
      await (kind === "got" ? confirmReceived({ orderId }) : reportNotReceived({ orderId }));
    } catch (caught) {
      console.error(caught);
      setError(caught instanceof ConvexError ? String(caught.data) : "Something went wrong. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  function confirmMissing() {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: "Report the parcel as not received?",
        message: "JORA and the brand will look into it. Receipt is not confirmed automatically while it is open.",
        options: ["Not received", "Cancel"],
        destructiveButtonIndex: 0,
        cancelButtonIndex: 1,
      },
      (index) => {
        if (index === 0) void run("missing");
      },
    );
  }

  if (shipment === null) {
    return (
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.title}>
          Shipping
        </Text>
        <Text style={styles.meta}>Waiting for the brand to ship the product.</Text>
      </View>
    );
  }

  const courier = COURIERS[shipment.courier as keyof typeof COURIERS];
  const trackUrl = shipment.trackingLink ?? courier?.portal;
  const stageLabel = TRACKING_STAGES.find((s) => s.id === shipment.stage)?.label ?? shipment.stage;
  const canAnswer = status === "shipped";

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        Shipping
      </Text>
      <View style={styles.row}>
        <Text style={styles.rowLabel}>Courier</Text>
        <Text style={styles.rowValue}>{courier?.label ?? shipment.courier}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.rowLabel}>{courier?.numberLabel ?? "Tracking number"}</Text>
        <Text selectable style={styles.rowValue}>
          {shipment.trackingNumber}
        </Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.rowLabel}>Stage</Text>
        <Text style={styles.rowValue}>{stageLabel}</Text>
      </View>
      {shipment.receivedAt !== undefined ? (
        <Text style={styles.meta}>You confirmed receipt on {formatDateTime(shipment.receivedAt)}.</Text>
      ) : null}
      {shipment.autoReceiveAt !== undefined && canAnswer ? (
        <Text style={styles.meta}>
          Receipt is confirmed automatically on {formatDateTime(shipment.autoReceiveAt)} unless you report a problem.
        </Text>
      ) : null}
      {shipment.problemReportedAt !== undefined ? (
        <Text style={styles.meta}>You reported this parcel as not received.</Text>
      ) : null}
      {trackUrl ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(trackUrl)}
          style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
        >
          <Text style={styles.secondaryText}>Track on {courier?.label ?? "the courier's site"}</Text>
        </Pressable>
      ) : null}
      {canAnswer ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: busy !== null }}
            disabled={busy !== null}
            onPress={() => void run("got")}
            style={({ pressed }) => [styles.primary, busy !== null && styles.disabled, pressed && styles.pressed]}
          >
            <Text style={styles.primaryText}>{busy === "got" ? "Saving…" : "I got it"}</Text>
          </Pressable>
          {shipment.stage === "delivered" && shipment.problemReportedAt === undefined ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy !== null }}
              disabled={busy !== null}
              onPress={confirmMissing}
              style={({ pressed }) => [styles.secondary, busy !== null && styles.disabled, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryText}>{busy === "missing" ? "Reporting…" : "Not received"}</Text>
            </Pressable>
          ) : null}
        </>
      ) : null}
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/** Card, row and button styles shared by the order steps. */
export const stepStyles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.card,
    gap: 10,
  },
  title: { ...type.h3, color: colors.ink },
  meta: { ...type.label, color: colors.inkSoft },
  body: { ...type.body, color: colors.ink },
  strong: { ...type.body, fontWeight: "600", fontFamily: fonts.semibold, color: colors.ink },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  rowLabel: { ...type.label, color: colors.inkSoft },
  rowValue: { ...type.label, color: colors.ink, flexShrink: 1, textAlign: "right" },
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
  feedback: { ...type.label, color: "#7A5300", backgroundColor: "#FCF1DC", padding: 12, borderRadius: radius.control },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
  error: { ...type.label, color: "#B3261E" },
});

const styles = stepStyles;
