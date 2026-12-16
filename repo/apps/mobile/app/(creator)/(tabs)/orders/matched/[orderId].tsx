import { api } from "@jora/backend/convex/_generated/api";
import { useQuery } from "convex/react";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";

import { BANGLADESH_MAP_SVG } from "@/assets/art/bangladeshMap";
import { JoraLogo } from "@/components/JoraLogo";
import { formatTaka } from "@/components/Money";
import { colors, fonts } from "@/lib/theme";

// The map box and the dots, in the board's points (map 190 × 240, dots from its 190 × 260 layer).
const MAP_W = 190;
const MAP_H = 240;
const K = MAP_H / 260;
const OFFSET_X = (MAP_W - 190 * K) / 2;
const at = (x: number, y: number) => ({ x: OFFSET_X + x * K, y: y * K });
const BRAND_DOT = at(98, 125);
const CREATOR_DOT = at(156, 194);
const MEET = at(127, 160);

const settle = Easing.bezier(0.25, 1, 0.5, 1);
const overshoot = Easing.bezier(0.34, 1.3, 0.64, 1);

/** The "জোড়া হলো · Matched" moment after a creator accepts an order (Matched board, creator side). */
export default function Matched() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const order = useQuery(api.orders.getMine, { orderId });
  const profile = useQuery(api.creatorProfiles.getMine);
  const [v] = useState(() => ({
    map: new Animated.Value(0),
    glide: new Animated.Value(0),
    one: new Animated.Value(0),
    halo: new Animated.Value(0),
    cardL: new Animated.Value(0),
    cardR: new Animated.Value(0),
    words: new Animated.Value(0),
    note: new Animated.Value(0),
    cta: new Animated.Value(0),
  }));

  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle("light");
      return () => setStatusBarStyle("dark");
    }, []),
  );

  useEffect(() => {
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) {
        Object.values(v).forEach((value) => value.setValue(1));
        return;
      }
      const go = (value: Animated.Value, duration: number, delay: number, easing = settle) =>
        Animated.timing(value, { toValue: 1, duration, delay, easing, useNativeDriver: true });
      Animated.parallel([
        go(v.map, 500, 500, Easing.out(Easing.ease)),
        go(v.cardL, 600, 600, overshoot),
        go(v.cardR, 600, 700, overshoot),
        go(v.glide, 700, 900),
        go(v.one, 450, 1550),
        go(v.halo, 1200, 1600, Easing.out(Easing.ease)),
        go(v.words, 500, 1700),
        go(v.note, 500, 2000, Easing.out(Easing.ease)),
        go(v.cta, 500, 2100),
      ]).start();
    });
    return () => {
      cancelled = true;
    };
  }, [v]);

  const up = (value: Animated.Value, from: number) => ({
    opacity: value,
    transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }],
  });
  const travel = (from: { x: number; y: number }) => ({
    opacity: v.glide.interpolate({ inputRange: [0, 0.9, 1], outputRange: [1, 1, 0] }),
    transform: [
      { translateX: v.glide.interpolate({ inputRange: [0, 1], outputRange: [0, MEET.x - from.x] }) },
      { translateY: v.glide.interpolate({ inputRange: [0, 1], outputRange: [0, MEET.y - from.y] }) },
    ],
  });
  const swing = (value: Animated.Value, side: -1 | 1) => ({
    opacity: value,
    transform: [
      { translateX: value.interpolate({ inputRange: [0, 1], outputRange: [30 * side, 0] }) },
      { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) },
      { rotate: value.interpolate({ inputRange: [0, 1], outputRange: [`${8 * side}deg`, `${2 * side}deg`] }) },
    ],
  });

  const brand = order?.businessName ?? "";
  const share = order ? order.price - order.platformFee : null;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 6, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.header}>
        <JoraLogo height={22} />
        <Pressable
          accessibilityLabel="Close"
          accessibilityRole="button"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}
        >
          <Text style={styles.closeX}>✕</Text>
        </Pressable>
      </View>

      <Animated.View style={[styles.words, up(v.words, 14)]}>
        <Text style={styles.bangla}>জোড়া হলো</Text>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={styles.matched}>
          Matched.
        </Text>
        {order ? (
          <Text style={styles.lead}>
            You and {brand} are on for {order.title}.
          </Text>
        ) : null}
      </Animated.View>

      <Animated.View importantForAccessibility="no-hide-descendants" style={[styles.mapBox, up(v.map, 14)]}>
        <SvgXml height={MAP_H} width={MAP_W} xml={BANGLADESH_MAP_SVG} />
        <Animated.View style={[styles.dot, dotAt(BRAND_DOT, 6.5), travel(BRAND_DOT)]} />
        <Animated.View style={[styles.dot, dotAt(CREATOR_DOT, 6.5), travel(CREATOR_DOT)]} />
        <Animated.View
          style={[
            styles.dot,
            dotAt(MEET, 20),
            {
              opacity: v.halo.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0.35, 0.2] }),
              transform: [{ scale: v.halo.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.6] }) }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.dot,
            dotAt(MEET, 9.2),
            {
              opacity: v.one.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }),
              transform: [{ scale: v.one.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.4, 1.25, 1] }) }],
            },
          ]}
        />
      </Animated.View>

      <View style={styles.cards}>
        <Animated.View style={[styles.card, styles.brandCard, swing(v.cardL, -1)]}>
          <Text style={styles.cardLabel}>Brand</Text>
          <Text style={styles.cardName}>{brand}</Text>
        </Animated.View>
        <Animated.View style={[styles.card, styles.creatorCard, swing(v.cardR, 1)]}>
          <Text style={styles.cardLabel}>Creator</Text>
          <Text style={styles.cardName}>{profile?.displayName ?? ""}</Text>
        </Animated.View>
      </View>

      {share !== null ? (
        <Animated.Text style={[styles.note, { opacity: v.note }]}>
          {formatTaka(share)} is held for you.
          {order?.orderType === "post_on_page" ? " First part comes after you post." : ""}
        </Animated.Text>
      ) : null}

      <Animated.View style={[styles.buttons, up(v.cta, 14)]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
        >
          <Text style={styles.primaryText}>Open the order</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            // Close Matched and the order sheet, then open the notes with the brand.
            router.dismissAll();
            router.push({ pathname: "/chat/[orderId]", params: { orderId } });
          }}
          style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
        >
          <Text style={styles.secondaryText}>Message {brand}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

function dotAt(point: { x: number; y: number }, r: number) {
  return { left: point.x - r, top: point.y - r, width: r * 2, height: r * 2, borderRadius: r };
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, backgroundColor: colors.night },
  header: { height: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  close: { width: 44, height: 44, marginRight: -12, alignItems: "center", justifyContent: "center" },
  closeX: { fontSize: 20, lineHeight: 24, color: colors.canvas },
  pressed: { transform: [{ scale: 0.97 }] },
  words: { alignItems: "center", marginTop: 8 },
  // Bangla falls to the system Bengali font (brand.md: never below body size).
  bangla: { fontSize: 40, lineHeight: 52, fontWeight: "700", color: colors.marigold },
  matched: {
    fontSize: 36,
    lineHeight: 38,
    fontWeight: "800",
    fontFamily: fonts.titleHeavy,
    letterSpacing: -1.08,
    color: colors.canvas,
  },
  lead: {
    marginTop: 12,
    maxWidth: 310,
    textAlign: "center",
    fontSize: 16,
    lineHeight: 26,
    fontFamily: fonts.regular,
    color: colors.canvas,
  },
  mapBox: { width: MAP_W, height: MAP_H, alignSelf: "center", marginTop: 16 },
  dot: { position: "absolute", backgroundColor: colors.marigold },
  cards: { flexDirection: "row", gap: 12, marginTop: 18 },
  card: { flex: 1, padding: 14, borderRadius: 16, borderWidth: 3, backgroundColor: colors.canvas },
  brandCard: { borderColor: colors.live },
  creatorCard: { borderColor: colors.teal },
  cardLabel: { fontSize: 12, lineHeight: 16, fontWeight: "600", fontFamily: fonts.semibold, color: colors.inkSoft },
  cardName: { fontSize: 17, lineHeight: 22, fontWeight: "700", fontFamily: fonts.title, color: colors.ink, marginTop: 2 },
  note: {
    marginTop: 16,
    textAlign: "center",
    fontSize: 14,
    lineHeight: 21,
    fontFamily: fonts.regular,
    color: "rgba(250,248,245,0.8)",
  },
  buttons: { marginTop: "auto", gap: 8 },
  primary: {
    minHeight: 50,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    backgroundColor: colors.marigold,
  },
  primaryText: { fontSize: 16, lineHeight: 22, fontWeight: "600", fontFamily: fonts.semibold, color: colors.ink },
  secondary: {
    minHeight: 50,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.canvas,
  },
  secondaryText: { fontSize: 16, lineHeight: 22, fontWeight: "600", fontFamily: fonts.semibold, color: colors.canvas },
});
