import { api } from "@jora/backend/convex/_generated/api";
import type { Id } from "@jora/backend/convex/_generated/dataModel";
import { useAction, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useState } from "react";
import { ActivityIndicator, Linking, Pressable, Text, View } from "react-native";

import { VideoPlayer } from "@/components/VideoPlayer";
import { formatDateTime, type OrderStatus } from "@/lib/orderText";
import { colors } from "@/lib/theme";

import { stepStyles as styles } from "./ShippingStep";

type Props = { orderId: Id<"orders">; status: OrderStatus };

type Playback = {
  deliveryId: Id<"deliveries">;
  url: string | null;
  error: string | null;
  refreshed: boolean;
};

// Statuses in which the creator sends a first draft or a new version.
const CAN_SEND: OrderStatus[] = ["in_progress", "revision_requested"];

/**
 * Sent versions, newest first, with the brand's change requests. Drafts are
 * uploaded on the website for now: the server needs a watermarked preview
 * that only the website can make (owner decision, 2026-12-15).
 */
export function DraftStep({ orderId, status }: Props) {
  const data = useQuery(api.deliveries.listForOrder, { orderId });
  const getPlaybackUrl = useAction(api.deliveryActions.getPlaybackUrl);
  const [playback, setPlayback] = useState<Playback | null>(null);

  async function loadUrl(deliveryId: Id<"deliveries">, refreshed = false) {
    setPlayback({ deliveryId, url: null, error: null, refreshed });
    try {
      const { url } = await getPlaybackUrl({ deliveryId });
      setPlayback((current) => (current?.deliveryId === deliveryId ? { ...current, url } : current));
    } catch (caught) {
      console.error(caught);
      const error =
        caught instanceof ConvexError ? String(caught.data) : "This video could not load. Please try again.";
      setPlayback((current) => (current?.deliveryId === deliveryId ? { ...current, error } : current));
    }
  }

  if (data === undefined) {
    return (
      <View style={styles.card}>
        <ActivityIndicator accessibilityLabel="Loading drafts" color={colors.primary} />
      </View>
    );
  }

  const versions = data?.versions ?? [];
  const canSend = CAN_SEND.includes(status);

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        Drafts
      </Text>
      {data ? (
        <Text style={styles.meta}>
          Free change requests used: {data.revisionsUsed} of {data.maxFreeRevisions}
        </Text>
      ) : null}
      {versions.length === 0 ? <Text style={styles.meta}>No draft sent yet.</Text> : null}
      {versions.map((version) => (
        <View key={version._id} style={{ gap: 6 }}>
          <Pressable
            accessibilityHint="Plays the video"
            accessibilityRole="button"
            onPress={() => void loadUrl(version._id)}
            style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
          >
            <Text style={styles.secondaryText}>
              ▶ Version {version.version} · {Math.round(version.durationSeconds)} s
            </Text>
          </Pressable>
          <Text style={styles.meta}>Sent {formatDateTime(version.createdAt)}</Text>
          {version.notes ? <Text style={styles.body}>{version.notes}</Text> : null}
          {version.feedback ? (
            <Text style={styles.feedback}>Brand asked for changes: {version.feedback}</Text>
          ) : null}
        </View>
      ))}
      {canSend ? (
        <>
          <Text style={styles.meta}>
            {status === "revision_requested"
              ? "Send your new version on jora.bd. Uploading drafts is coming to the app soon."
              : "Send your draft on jora.bd. Uploading drafts is coming to the app soon."}
          </Text>
          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL(`https://jora.bd/creator/orders/${orderId}`)}
            style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
          >
            <Text style={styles.primaryText}>Upload on jora.bd</Text>
          </Pressable>
        </>
      ) : null}
      {playback ? (
        <VideoPlayer
          error={playback.error}
          onClose={() => setPlayback(null)}
          onExpired={() => void loadUrl(playback.deliveryId, true)}
          refreshed={playback.refreshed}
          url={playback.url}
        />
      ) : null}
    </View>
  );
}
