import { Text, type TextProps } from "react-native";

import { formatTaka } from "@/lib/money";

export { formatTaka };

export function Money({ amount, ...props }: TextProps & { amount: number }) {
  return <Text {...props}>{formatTaka(amount)}</Text>;
}
