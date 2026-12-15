import { useAuth } from "@clerk/expo";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, radius, spacing, type } from "@/lib/theme";

export default function WebOnly() {
  const { signOut } = useAuth();

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.center}>
        <Text style={styles.wordmark} accessibilityRole="header">
          JORA
        </Text>
        <Text style={styles.title}>JORA for brands is on the web</Text>
        <Text style={styles.helper}>The app is for creators. Brands and admins use jora.bd.</Text>
        <Pressable
          style={styles.primary}
          onPress={() => Linking.openURL("https://jora.bd")}
          accessibilityRole="link"
        >
          <Text style={styles.primaryText}>Open jora.bd</Text>
        </Pressable>
        <Pressable style={styles.secondary} onPress={() => signOut()} accessibilityRole="button">
          <Text style={styles.secondaryText}>Sign out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas, paddingHorizontal: spacing.gutter },
  center: { flex: 1, justifyContent: "center", gap: 12 },
  wordmark: { ...type.h2, color: colors.primary, letterSpacing: 2 },
  title: { ...type.h1, color: colors.ink },
  helper: { ...type.body, color: colors.inkSoft },
  primary: {
    minHeight: spacing.cta,
    marginTop: 12,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.control,
    backgroundColor: colors.primary,
  },
  primaryText: { ...type.button, color: "#fff" },
  secondary: {
    minHeight: spacing.cta,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.inkSoft,
    backgroundColor: colors.card,
  },
  secondaryText: { ...type.button, color: colors.ink },
});
