import { StyleSheet, Text, TextInput, type TextInputProps, View } from "react-native";

import { colors, radius, spacing, type } from "@/lib/theme";

type Props = TextInputProps & { label: string; error?: string; hint?: string };

/** A labelled text input with its error and hint underneath. */
export function Field({ label, error, hint, style, ...input }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        style={[styles.input, input.multiline && styles.multiline, style]}
        {...input}
      />
      {hint && !error ? <Text style={styles.hint}>{hint}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  label: { ...type.label, color: colors.ink },
  input: {
    ...type.body,
    minHeight: spacing.tap,
    paddingHorizontal: 12,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.field,
    backgroundColor: colors.card,
    color: colors.ink,
  },
  multiline: { minHeight: 112, paddingTop: 12, textAlignVertical: "top" },
  hint: { ...type.label, color: colors.inkSoft },
  error: { ...type.label, color: colors.danger },
});
