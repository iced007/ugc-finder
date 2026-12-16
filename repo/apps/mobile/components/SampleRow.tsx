import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts, radius, spacing, type } from "@/lib/theme";

export type ChipTone = "attention" | "done" | "stopped" | "neutral";

export type RowAction = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  destructive?: boolean;
};

type Props = {
  title: string;
  meta: string;
  chip: { label: string; tone: ChipTone } | null;
  /** 0 to 100 while uploading, otherwise null. */
  progress: number | null;
  error: string | null;
  /** Set when the sample can play. */
  onPlay?: () => void;
  actions: RowAction[];
};

const CHIP_COLORS: Record<ChipTone, { bg: string; fg: string }> = {
  attention: { bg: "#FCF1DC", fg: "#7A5300" },
  done: { bg: "#E3F2E8", fg: "#1E6B3A" },
  stopped: { bg: colors.liveSoft, fg: colors.live },
  neutral: { bg: colors.sand, fg: colors.inkSoft },
};

export function SampleRow({ title, meta, chip, progress, error, onPlay, actions }: Props) {
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityHint={onPlay ? "Plays the video" : undefined}
        accessibilityLabel={`${title}, ${meta}${chip ? `, ${chip.label}` : ""}`}
        accessibilityRole={onPlay ? "button" : undefined}
        disabled={!onPlay}
        onPress={onPlay}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
      >
        <View style={styles.thumb}>
          <Text style={styles.thumbIcon}>{onPlay ? "▶" : "…"}</Text>
        </View>
        <View style={styles.text}>
          <Text numberOfLines={2} style={styles.title}>
            {title}
          </Text>
          <Text style={styles.meta}>{meta}</Text>
          {chip ? (
            <View style={[styles.chip, { backgroundColor: CHIP_COLORS[chip.tone].bg }]}>
              <Text style={[styles.chipText, { color: CHIP_COLORS[chip.tone].fg }]}>{chip.label}</Text>
            </View>
          ) : null}
        </View>
      </Pressable>
      {progress !== null ? (
        <View
          accessibilityLabel="Upload progress"
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: progress }}
          style={styles.track}
        >
          <View style={[styles.bar, { width: `${progress}%` }]} />
        </View>
      ) : null}
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {actions.length > 0 ? (
        <View style={styles.actions}>
          {actions.map((action) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: action.disabled }}
              disabled={action.disabled}
              key={action.label}
              onPress={action.onPress}
              style={({ pressed }) => [
                styles.action,
                action.disabled && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.actionText, action.destructive && styles.destructive]}>
                {action.label}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: radius.card,
    borderWidth: 1,
    padding: spacing.card,
    gap: 12,
  },
  main: { flexDirection: "row", gap: 12, minHeight: spacing.tap },
  pressed: { opacity: 0.6 },
  thumb: {
    width: 56,
    height: 72,
    borderRadius: radius.control,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbIcon: { ...type.h3, color: colors.primary },
  text: { flex: 1, gap: 2 },
  title: { ...type.body, fontWeight: "600", fontFamily: fonts.semibold, color: colors.ink },
  meta: { ...type.label, color: colors.inkSoft },
  chip: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, marginTop: 4 },
  chipText: { ...type.caption },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.sand, overflow: "hidden" },
  bar: { height: 6, backgroundColor: colors.primary },
  error: { ...type.label, color: "#B3261E" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  action: {
    minHeight: spacing.tap,
    paddingHorizontal: 16,
    justifyContent: "center",
    borderRadius: radius.control,
    borderColor: colors.line,
    borderWidth: 1,
  },
  actionText: { ...type.button, color: colors.primary },
  destructive: { color: "#B3261E" },
  disabled: { opacity: 0.5 },
});
