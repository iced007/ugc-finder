import { useQuery } from "convex/react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "@jora/backend/convex/_generated/api";
import { colors, radius, spacing, type } from "@/lib/theme";

export default function Home() {
  // Public query: approved creator profile IDs only (capped at SITEMAP_MAX_CREATORS).
  const creators = useQuery(api.creators.listForSitemap);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.center}>
        <Text style={styles.wordmark} accessibilityRole="header">
          JORA
        </Text>
        <View style={styles.card}>
          {creators === undefined ? (
            <ActivityIndicator color={colors.primary} accessibilityLabel="Loading" />
          ) : (
            <Text style={styles.count}>{creators.length}</Text>
          )}
          <Text style={styles.label}>approved creators</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas, paddingHorizontal: spacing.gutter },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 24 },
  wordmark: { ...type.h1, color: colors.primary, letterSpacing: 2 },
  card: {
    minWidth: 200,
    minHeight: 96,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    padding: spacing.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  count: { ...type.h2, color: colors.ink, fontVariant: ["tabular-nums"] },
  label: { ...type.label, color: colors.inkSoft },
});
