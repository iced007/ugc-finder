import { api } from "@jora/backend/convex/_generated/api";
import { useQuery } from "convex/react";
import { type Href, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { LargeTitleScreen } from "@/components/LargeTitleScreen";
import { formatTaka } from "@/components/Money";
import { RowGroup } from "@/components/OrderRow";
import { colors, fonts, radius, spacing, type } from "@/lib/theme";

const PAYOUT_NAMES: Record<string, string> = { bkash: "bKash", nagad: "Nagad", rocket: "Rocket" };

/** Up to two capital letters from the name, for the avatar. */
function initials(name: string) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]);
  return letters.join("").toUpperCase() || "?";
}

/** The Profile tab on the Home board: who you are, then the places you change things. */
export default function Me() {
  const router = useRouter();
  const me = useQuery(api.users.me);
  const profile = useQuery(api.creatorProfiles.getMine);
  const wallet = useQuery(api.wallet.getMine);
  const samples = useQuery(api.samples.listMine);

  const name = profile?.displayName || me?.username || "";
  const details = [me?.username ? `@${me.username}` : null, profile?.categories[0] ?? null]
    .filter(Boolean)
    .join(" · ");
  const payout = wallet?.payout
    ? `${PAYOUT_NAMES[wallet.payout.method] ?? wallet.payout.method} ${wallet.payout.maskedNumber}`
    : "Add";

  const rows: { label: string; value: string; href: Href }[] = [
    { label: "Edit profile", value: profile ? "" : "Not saved yet", href: "/profile" },
    { label: "My rate", value: profile ? `From ${formatTaka(profile.pricePerVideo)}` : "", href: "/profile" },
    { label: "Samples", value: samples ? String(samples.length) : "", href: "/samples" },
    { label: "Earnings", value: "", href: "/earnings" },
    { label: "Payouts", value: payout, href: "/payout" },
  ];

  return (
    <LargeTitleScreen title="Profile">
      <View style={styles.card}>
        <View style={styles.avatar}>
          <Text allowFontScaling={false} style={styles.avatarText}>{initials(name)}</Text>
        </View>
        <View style={styles.who}>
          <Text style={styles.name}>{name}</Text>
          {details ? <Text style={styles.details}>{details}</Text> : null}
        </View>
      </View>

      <RowGroup>
        {rows.map((row, index) => (
          <Pressable
            accessibilityRole="button"
            key={row.label}
            onPress={() => router.push(row.href)}
            style={({ pressed }) => [styles.row, index < rows.length - 1 && styles.line, pressed && styles.pressed]}
          >
            <Text style={styles.rowLabel}>{row.label}</Text>
            <View style={styles.rowEnd}>
              {row.value ? <Text style={styles.rowValue}>{row.value}</Text> : null}
              <Text style={styles.chevron}>›</Text>
            </View>
          </Pressable>
        ))}
      </RowGroup>
    </LargeTitleScreen>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: spacing.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.ink,
  },
  // The pink-light of the night screens, on ink.
  avatarText: { fontSize: 20, lineHeight: 24, fontWeight: "700", fontFamily: fonts.title, color: "#F48FB1" },
  who: { flex: 1, gap: 2 },
  name: { ...type.h3, color: colors.ink },
  details: { fontSize: 14, lineHeight: 20, fontFamily: fonts.regular, color: colors.inkSoft },
  row: {
    minHeight: 52,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.card,
  },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line },
  pressed: { backgroundColor: colors.sand },
  rowLabel: { ...type.body, color: colors.ink },
  rowEnd: { flexDirection: "row", alignItems: "center", gap: 8, marginLeft: "auto" },
  rowValue: { fontSize: 14, lineHeight: 20, fontFamily: fonts.regular, color: colors.inkSoft },
  chevron: { fontSize: 22, lineHeight: 26, fontFamily: fonts.regular, color: colors.muted },
});
