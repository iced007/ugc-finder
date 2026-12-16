import { api } from "@jora/backend/convex/_generated/api";
import { ORDER_TEXT_MAX_CHARS } from "@jora/backend/convex/lib/config";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { formatDateTime } from "@/lib/orderText";
import { colors, fonts, type } from "@/lib/theme";

/** One order's notes with the brand, as a chat. Read-only once the order is closed. */
export default function ChatThread() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const thread = useQuery(api.messages.listForOrder, { orderId });
  const order = useQuery(api.orders.getMine, { orderId });
  const send = useMutation(api.messages.send);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const text = body.trim();
    if (text.length === 0 || !order) return;
    setBusy(true);
    setError(null);
    try {
      await send({ orderId: order._id, body: text });
      setBody("");
    } catch (err) {
      setError(err instanceof ConvexError ? String(err.data) : "The note did not send. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (thread === undefined || order === undefined) {
    return (
      <View style={styles.center}>
        <ActivityIndicator accessibilityLabel="Loading notes" color={colors.primary} />
      </View>
    );
  }
  if (thread === null || order === null) {
    return (
      <View style={styles.center}>
        <Text style={styles.meta}>This chat is not available.</Text>
      </View>
    );
  }

  // Newest at the bottom: the list is inverted, so it starts scrolled to the end.
  const notes = [...thread.notes].reverse();

  return (
    <SafeAreaView edges={["bottom"]} style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={100} style={styles.screen}>
        <View style={styles.head}>
          <Text accessibilityRole="header" style={styles.title}>
            {order.businessName}
          </Text>
          <Text style={styles.meta}>{order.title}</Text>
        </View>
        <FlatList
          contentContainerStyle={styles.list}
          data={notes}
          inverted
          keyExtractor={(note) => note._id}
          ListEmptyComponent={
            <Text style={[styles.meta, styles.emptyText]}>No notes yet. Ask the brand anything about the order.</Text>
          }
          renderItem={({ item }) => (
            <View style={[styles.bubble, item.fromMe ? styles.mine : styles.theirs]}>
              <Text style={[styles.body, item.fromMe && styles.mineText]}>{item.body}</Text>
              <Text style={[styles.time, item.fromMe && styles.mineTime]}>{formatDateTime(item.createdAt)}</Text>
            </View>
          )}
        />
        {thread.open ? (
          <View style={styles.composer}>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <View style={styles.composeRow}>
              <TextInput
                accessibilityLabel="Note to the brand"
                maxLength={ORDER_TEXT_MAX_CHARS}
                multiline
                onChangeText={setBody}
                placeholder="Write a note"
                placeholderTextColor={colors.muted}
                style={styles.input}
                value={body}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: busy || body.trim().length === 0 }}
                disabled={busy || body.trim().length === 0}
                onPress={() => void submit()}
                style={({ pressed }) => [
                  styles.send,
                  (busy || body.trim().length === 0) && styles.sendOff,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.sendText}>{busy ? "Sending…" : "Send"}</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Text style={[styles.meta, styles.closed]}>This order is closed, so its notes are read-only.</Text>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.canvas, padding: 20 },
  head: { paddingHorizontal: 20, paddingBottom: 8, gap: 2 },
  title: { ...type.h2, color: colors.ink },
  meta: { fontSize: 14, lineHeight: 20, fontFamily: fonts.regular, color: colors.inkSoft },
  list: { paddingHorizontal: 16, paddingVertical: 12, gap: 8, flexGrow: 1 },
  emptyText: { textAlign: "center", padding: 24, transform: [{ scaleY: -1 }] },
  bubble: { maxWidth: "82%", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8, gap: 2 },
  mine: { alignSelf: "flex-end", backgroundColor: colors.primaryFill, borderBottomRightRadius: 6 },
  theirs: {
    alignSelf: "flex-start",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderBottomLeftRadius: 6,
  },
  body: { ...type.body, color: colors.ink },
  mineText: { color: "#fff" },
  time: { ...type.caption, color: colors.inkSoft },
  mineTime: { color: "rgba(255,255,255,0.8)" },
  composer: {
    gap: 6,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  composeRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  input: {
    ...type.body,
    flex: 1,
    minHeight: 44,
    maxHeight: 140,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.field,
    backgroundColor: colors.card,
    color: colors.ink,
  },
  send: {
    minHeight: 44,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: colors.primaryFill,
  },
  sendOff: { opacity: 0.5 },
  pressed: { transform: [{ scale: 0.97 }] },
  sendText: { ...type.button, color: "#fff" },
  error: { ...type.label, color: colors.danger },
  closed: { textAlign: "center", padding: 16 },
});
