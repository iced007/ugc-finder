import { api } from "@jora/backend/convex/_generated/api";
import { useQuery } from "convex/react";
import { Tabs } from "expo-router";

import { colors } from "@/lib/theme";

// Signed-out and unfinished users never reach this group: app/_layout.tsx guards it.
export default function CreatorLayout() {
  const orders = useQuery(api.orders.listForCreator);
  // Orders waiting for the creator's accept or decline.
  const waiting = orders?.filter((order) => order.status === "paid_in_escrow").length ?? 0;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.inkSoft,
        tabBarLabelStyle: { fontSize: 12, fontWeight: "500" },
        tabBarStyle: { minHeight: 56 },
      }}
    >
      <Tabs.Screen name="home" options={{ title: "Home" }} />
      <Tabs.Screen
        name="orders"
        options={{
          title: "Orders",
          tabBarBadge: waiting > 0 ? waiting : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.live },
        }}
      />
      <Tabs.Screen name="samples" options={{ title: "Samples" }} />
      <Tabs.Screen name="earnings" options={{ title: "Earnings" }} />
      {/* Opened from Home, so it is not a tab. */}
      <Tabs.Screen name="profile" options={{ href: null }} />
      {/* Opened from Earnings. */}
      <Tabs.Screen name="payout" options={{ href: null }} />
    </Tabs>
  );
}
