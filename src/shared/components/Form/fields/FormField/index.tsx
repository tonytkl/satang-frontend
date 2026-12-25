import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  colors,
  spacing,
  typography,
} from "@/shared/theme/tokens";

type FormFieldProps = {
  children: ReactNode;
  label: string;
  error?: string;
  errorId?: string;
};

export function FormField({
  children,
  label,
  error,
  errorId,
}: FormFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {error && (
        <Text nativeID={errorId} style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.sm,
  },
  label: {
    color: colors.text,
    fontFamily: typography.fontFamily.body.medium,
    fontSize: typography.fontSize.sm,
  },
  error: {
    color: colors.danger,
    fontFamily: typography.fontFamily.body.regular,
    fontSize: typography.fontSize.xs,
    lineHeight: typography.fontSize.xs * typography.lineHeight.normal,
  },
});
