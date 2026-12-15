import { Pressable, StyleSheet, Text, View } from "react-native";

import { formatTaka } from "@/components/Money";
import { TONE_COLORS, type Tone } from "@/lib/orderText";
import { colors, radius, spacing, type } from "@/lib/theme";

type Props = {
  title: string;
  brand: string;
  price: number;
  status: { label: string; tone: Tone };
  campaign: boolean;
  /** A date line, or the time left to accept. */
  detail: string;
  urgent?: boolean;
  onPress: () => void;
};

export function OrderRow({ title, brand, price, status, campaign, detail, urgent, onPress }: Props) {
  const chip = TONE_COLORS[status.tone];
  return (
    <Pressable
      accessibilityHint="Opens the order"
      accessibilityLabel={`${title}, ${brand}, ${formatTaka(price)}, ${status.label}, ${detail}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <Text numberOfLines={2} style={styles.title}>
          {title}
        </Text>
        <Text style={styles.meta}>
          {brand} · {formatTaka(price)}
        </Text>
        <Text style={[styles.meta, urgent && styles.urgent]}>{detail}</Text>
        <View style={styles.chips}>
          {campaign ? (
            <View style={[styles.chip, { backgroundColor: TONE_COLORS.neutral.bg }]}>
              <Text style={[styles.chipText, { color: TONE_COLORS.neutral.fg }]}>Campaign</Text>
            </View>
          ) : null}
          <View style={[styles.chip, { backgroundColor: chip.bg }]}>
            <Text style={[styles.chipText, { color: chip.fg }]}>{status.label}</Text>
          </View>
        </View>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: spacing.tap,
    padding: spacing.card,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.card,
  },
  pressed: { opacity: 0.6 },
  text: { flex: 1, gap: 2 },
  title: { ...type.body, fontWeight: "700", color: colors.ink },
  meta: { ...type.label, color: colors.inkSoft },
  urgent: { color: colors.primary, fontWeight: "700" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  chip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 },
  chipText: { ...type.caption },
  chevron: { ...type.h3, color: colors.inkSoft },
});
