import { StyleSheet, TextInput, type TextInputProps } from "react-native";
import {
  borderWidths,
  colors,
  padding,
  radii,
  typography,
} from "@/shared/theme/tokens";

type FormTextInputProps = TextInputProps & {
  invalid?: boolean;
  "aria-describedby"?: string;
  "aria-errormessage"?: string;
  "aria-invalid"?: boolean;
};

export function FormTextInput({
  invalid = false,
  ...props
}: FormTextInputProps) {
  return (
    <TextInput
      {...props}
      aria-invalid={props["aria-invalid"] ?? (invalid ? true : undefined)}
      placeholderTextColor={props.placeholderTextColor ?? colors.textMuted}
      style={[
        styles.input,
        invalid && styles.inputInvalid,
        props.style,
      ]}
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
  inputInvalid: {
    borderColor: colors.danger,
    borderWidth: borderWidths.thick,
  },
});
