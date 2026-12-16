import { Stack } from "expo-router";

import { colors } from "@/lib/theme";

// A native Back button with no title: these screens draw their own large title.
const pushed = {
  headerShown: true,
  title: "",
  headerShadowVisible: false,
  headerTintColor: colors.primary,
  headerStyle: { backgroundColor: colors.canvas },
} as const;

// Signed-out and unfinished users never reach this group: app/_layout.tsx guards it.
// The tabs sit at the bottom of this stack; the other screens are pushed over them.
export default function CreatorLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
      <Stack.Screen name="(tabs)" />
      {/* Profile and Payout keep their own Back button (swipe back works too). */}
      <Stack.Screen name="profile" />
      <Stack.Screen name="payout" />
      <Stack.Screen name="samples" options={{ ...pushed, headerBackTitle: "Profile" }} />
      <Stack.Screen name="earnings" options={{ ...pushed, headerBackTitle: "Profile" }} />
      <Stack.Screen name="chat/[orderId]" options={{ ...pushed, headerBackTitle: "Chat" }} />
    </Stack>
  );
}
