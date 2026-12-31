import type { CSSProperties } from "react";
import { StyleSheet, View } from "react-native";
import type { FormDatePickerProps } from "@/shared/components/Form/fields/FormDatePicker";
import {
  borderWidths,
  colors,
  padding,
  radii,
  typography,
} from "@/shared/theme/tokens";

const webInputStyle: CSSProperties = {
  width: "100%",
  height: 50,
  boxSizing: "border-box",
  paddingLeft: padding.controlHorizontal,
  paddingRight: padding.controlHorizontal,
  borderRadius: radii.md,
  borderWidth: borderWidths.thin,
  borderStyle: "solid",
  borderColor: colors.border,
  backgroundColor: colors.surface,
  color: colors.text,
  fontFamily: typography.fontFamily.body.regular,
  fontSize: typography.fontSize.md,
  outline: "none",
};

export function FormDatePicker({
  accessibilityLabel,
  value,
  onChange,
}: FormDatePickerProps) {
  return (
    <View style={styles.container}>
      <input
        aria-label={accessibilityLabel}
        onChange={(event) => onChange(event.target.value)}
        style={webInputStyle}
        type="date"
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
});
