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
};

export function FormField({ children, label }: FormFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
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
});
