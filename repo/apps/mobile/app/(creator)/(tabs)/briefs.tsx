import { api } from "@jora/backend/convex/_generated/api";
import { useQuery } from "convex/react";
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { LargeTitleScreen } from "@/components/LargeTitleScreen";
import { formatTaka } from "@/components/Money";
import { formatDate } from "@/lib/orderText";
import { colors, fonts, radius, spacing, type } from "@/lib/theme";

// Applying needs the campaign terms, which live on the website for now.
const APPLY_URL = "https://jora.bd/creator/campaigns";

/** Open campaigns from brands, as the Briefs tab on the Home board. */
export default function Briefs() {
  const open = useQuery(api.applications.listOpen, { page: 0 });

  return (
    <LargeTitleScreen title="Briefs">
      {open === undefined ? (
        <ActivityIndicator accessibilityLabel="Loading briefs" color={colors.primary} />
      ) : open === null ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Briefs open once you are approved</Text>
          <Text style={styles.meta}>
            Finish your profile and add a sample. Brands&apos; open briefs show here after we approve you.
          </Text>
        </View>
      ) : open.campaigns.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.meta}>No open briefs right now. New ones show here when brands post them.</Text>
        </View>
      ) : (
        <>
          {open.campaigns.map((brief) => (
            <Pressable
              accessibilityHint="Opens jora.bd to apply"
              accessibilityRole="button"
              key={brief._id}
              onPress={() => void Linking.openURL(APPLY_URL)}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            >
              <View style={styles.head}>
                <Text style={styles.brand}>{brief.businessName}</Text>
                {brief.applied ? (
                  <View style={[styles.badge, styles.applied]}>
                    <Text style={[styles.badgeText, styles.appliedText]}>Applied</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.cardTitle}>{brief.title}</Text>
              <Text style={styles.meta}>
                {[brief.category, `${brief.placesLeft} ${brief.placesLeft === 1 ? "place" : "places"} left`]
                  .filter(Boolean)
                  .join(" · ")}
                {` · Apply by ${formatDate(brief.applyBy)}`}
              </Text>
              <Text style={styles.budget}>
                {brief.fixedPrice !== null ? formatTaka(brief.fixedPrice) : `Up to ${formatTaka(brief.maxEarning)}`}
              </Text>
            </Pressable>
          ))}
          <Text style={styles.note}>
            {open.hasMore ? "More briefs are on jora.bd. " : ""}You apply on jora.bd for now, where the campaign terms
            are.
          </Text>
        </>
      )}
    </LargeTitleScreen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 6,
    padding: spacing.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  pressed: { transform: [{ scale: 0.97 }] },
  head: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  brand: { fontSize: 13, lineHeight: 18, fontWeight: "500", fontFamily: fonts.medium, color: colors.inkSoft },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { ...type.caption, fontWeight: "600", fontFamily: fonts.semibold },
  applied: { backgroundColor: colors.doneSoft },
  appliedText: { color: colors.done },
  cardTitle: { fontSize: 18, lineHeight: 24, fontWeight: "700", fontFamily: fonts.title, color: colors.ink },
  meta: { fontSize: 14, lineHeight: 20, fontFamily: fonts.regular, color: colors.inkSoft },
  budget: {
    ...type.body,
    fontWeight: "600",
    fontFamily: fonts.semibold,
    color: colors.primary,
    fontVariant: ["tabular-nums"],
  },
  note: { ...type.caption, color: colors.muted },
});
