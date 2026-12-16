import { type ReactNode, useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { formatTaka } from "@/components/Money";
import { type OrderStatus, STATUS_TONES, TONE_COLORS, type Tone } from "@/lib/orderText";
import { colors, fonts, radius, type } from "@/lib/theme";

/** Text size at which a row stacks its parts (the Home largest-text board). */
const STACK_AT = 1.6;

/** The short pill words on the Home board; the order page keeps the full status. */
export function shortStatus(status: OrderStatus, yourTurn: boolean): { label: string; tone: Tone } {
  if (yourTurn) return { label: "Waiting on you", tone: "attention" };
  if (status === "live_period") return { label: "Live", tone: "live" };
  if (status === "draft_submitted") return { label: "In review", tone: "progress" };
  if (status === "offered" || status === "awaiting_payment") return { label: "Waiting on brand", tone: "neutral" };
  const tone = STATUS_TONES[status];
  if (tone === "done") return { label: "Paid", tone };
  if (tone === "stopped") return { label: "Closed", tone };
  if (tone === "attention") return { label: "Needs a look", tone };
  return { label: "In progress", tone };
}

/** Up to two capital letters from the brand name, for the avatar. */
function initials(name: string) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]);
  return letters.join("").toUpperCase() || "?";
}

/** One white card that holds a list of rows, as on the board. */
export function RowGroup({ children }: { children: ReactNode }) {
  return <View style={styles.group}>{children}</View>;
}

type Props = {
  brand: string;
  /** The second line: what the order is and its next date. */
  what: string;
  status: { label: string; tone: Tone };
  /** Shown on the right above the pill (Orders); Home leaves it out. */
  amount?: number;
  avatar?: boolean;
  /** Colours the second line when time is short. */
  urgent?: boolean;
  last?: boolean;
  onPress: () => void;
};

export function OrderRow({ brand, what, status, amount, avatar, urgent, last, onPress }: Props) {
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= STACK_AT;
  const chip = TONE_COLORS[status.tone];
  const pill = (
    <View style={[styles.chip, { backgroundColor: chip.bg }]}>
      {status.tone === "live" ? <LiveDot /> : null}
      <Text style={[styles.chipText, { color: chip.fg }]}>{status.label}</Text>
    </View>
  );

  return (
    <Pressable
      accessibilityHint="Opens the order"
      accessibilityLabel={[brand, what, amount !== undefined ? formatTaka(amount) : null, status.label]
        .filter(Boolean)
        .join(", ")}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, stacked && styles.rowStacked, !last && styles.line, pressed && styles.pressed]}
    >
      {avatar && !stacked ? (
        <View style={styles.avatar}>
          <Text allowFontScaling={false} style={styles.avatarText}>{initials(brand)}</Text>
        </View>
      ) : null}
      <View style={styles.text}>
        <Text style={styles.brand}>{brand}</Text>
        <Text style={[styles.what, urgent && styles.urgent]}>{what}</Text>
        {stacked ? pill : null}
      </View>
      {stacked ? null : (
        <View style={styles.right}>
          {amount !== undefined ? <Text style={styles.amount}>{formatTaka(amount)}</Text> : null}
          {pill}
        </View>
      )}
      {stacked || amount !== undefined ? null : <Text style={styles.chevron}>›</Text>}
    </Pressable>
  );
}

/** The pink dot that pulses every 2 seconds, the only motion that repeats. Still under Reduce Motion. */
function LiveDot() {
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 2000,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    );
    let stopped = false;
    function apply(reduce: boolean) {
      if (stopped) return;
      if (reduce) {
        loop.stop();
        pulse.setValue(1);
      } else {
        pulse.setValue(0);
        loop.start();
      }
    }
    void AccessibilityInfo.isReduceMotionEnabled().then(apply);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", apply);
    return () => {
      stopped = true;
      loop.stop();
      sub.remove();
    };
  }, [pulse]);

  // The ring grows from the dot and fades out by 70% of the cycle, as on the website.
  const ringScale = pulse.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 2.5, 2.5] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.55, 0, 0] });

  return (
    <View style={styles.dotWrap}>
      <Animated.View style={[styles.dot, styles.ring, { opacity: ringOpacity, transform: [{ scale: ringScale }] }]} />
      <View style={styles.dot} />
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.card,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 68,
    paddingVertical: 10,
    paddingLeft: 14,
    paddingRight: 12,
    backgroundColor: colors.card,
  },
  rowStacked: { flexDirection: "column", alignItems: "flex-start", paddingRight: 14 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line },
  pressed: { backgroundColor: colors.sand },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primarySoft,
  },
  avatarText: { ...type.label, fontWeight: "600", fontFamily: fonts.semibold, color: colors.primary },
  text: { flex: 1, gap: 2, alignSelf: "stretch", justifyContent: "center" },
  brand: { ...type.body, lineHeight: 22, fontWeight: "600", fontFamily: fonts.semibold, color: colors.ink },
  what: { fontSize: 13, lineHeight: 18, fontFamily: fonts.regular, color: colors.inkSoft },
  urgent: { color: colors.attention, fontWeight: "700", fontFamily: fonts.bold },
  right: { alignItems: "flex-end", gap: 4 },
  amount: {
    ...type.body,
    lineHeight: 22,
    fontWeight: "600",
    fontFamily: fonts.semibold,
    color: colors.ink,
    fontVariant: ["tabular-nums"],
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 2,
  },
  chipText: { ...type.caption, fontWeight: "600", fontFamily: fonts.semibold },
  dotWrap: { width: 8, height: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.live },
  ring: { position: "absolute" },
  chevron: { fontSize: 22, lineHeight: 26, fontFamily: fonts.regular, color: colors.muted },
});
