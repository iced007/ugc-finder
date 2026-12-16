import { api } from "@jora/backend/convex/_generated/api";
import { useQuery } from "convex/react";
import { NativeTabs } from "expo-router/native-tabs";

import { colors } from "@/lib/theme";

// The system tab bar: Liquid Glass on iOS 26, which also handles Reduce Transparency
// and Increase Contrast. Tabs as on the Home board; Samples, Earnings, the profile form
// and Payout are pushed over the tabs from app/(creator)/_layout.tsx.
export default function TabsLayout() {
  const orders = useQuery(api.orders.listForCreator);
  // Orders waiting for the creator's accept or decline.
  const waiting = orders?.filter((order) => order.status === "paid_in_escrow").length ?? 0;

  return (
    <NativeTabs tintColor={colors.primary}>
      <NativeTabs.Trigger name="home">
        <NativeTabs.Trigger.Icon sf={{ default: "house", selected: "house.fill" }} />
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="briefs">
        <NativeTabs.Trigger.Icon sf={{ default: "doc.text", selected: "doc.text.fill" }} />
        <NativeTabs.Trigger.Label>Briefs</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="orders">
        <NativeTabs.Trigger.Icon sf={{ default: "shippingbox", selected: "shippingbox.fill" }} />
        <NativeTabs.Trigger.Label>Orders</NativeTabs.Trigger.Label>
        {waiting > 0 ? <NativeTabs.Trigger.Badge>{String(waiting)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="chat">
        <NativeTabs.Trigger.Icon sf={{ default: "bubble.left", selected: "bubble.left.fill" }} />
        <NativeTabs.Trigger.Label>Chat</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="me">
        <NativeTabs.Trigger.Icon sf={{ default: "person.crop.circle", selected: "person.crop.circle.fill" }} />
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
