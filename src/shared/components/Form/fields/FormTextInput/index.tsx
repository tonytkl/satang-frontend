import { StyleSheet, TextInput, type TextInputProps } from "react-native";
import {
  borderWidths,
  colors,
  padding,
  radii,
  typography,
} from "@/shared/theme/tokens";

export function FormTextInput(props: TextInputProps) {
  return (
    <TextInput
      {...props}
      placeholderTextColor={props.placeholderTextColor ?? colors.textMuted}
      style={[styles.input, props.style]}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    height: 50,
    paddingHorizontal: padding.controlHorizontal,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    fontFamily: typography.fontFamily.body.regular,
    fontSize: typography.fontSize.md,
  },
});
