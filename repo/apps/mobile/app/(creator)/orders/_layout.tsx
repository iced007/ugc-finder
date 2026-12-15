import { Stack } from "expo-router";

import { colors } from "@/lib/theme";

// A stack inside the Orders tab, so the order page has the iOS back arrow.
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
      <Stack.Screen name="[orderId]" options={{ title: "Order", headerBackTitle: "Orders" }} />
    </Stack>
  );
}
