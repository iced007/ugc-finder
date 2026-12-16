import { Stack } from "expo-router";

import { colors } from "@/lib/theme";

// A stack inside the Orders tab, so the order page can open as a native sheet.
export default function OrdersLayout() {
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerStyle: { backgroundColor: colors.canvas },
        contentStyle: { backgroundColor: colors.canvas },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      {/* As on the board: the order slides up as a sheet, the list behind scales back,
          and a swipe down closes it. */}
      <Stack.Screen name="[orderId]" options={{ presentation: "modal", headerShown: false }} />
      {/* After accepting: the night Matched screen covers everything, then closes back to the order. */}
      <Stack.Screen name="matched/[orderId]" options={{ presentation: "fullScreenModal", headerShown: false }} />
    </Stack>
  );
}
