import { CircleAlert } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import {
  colors,
  iconSizes,
  padding,
  radii,
  spacing,
  typography,
} from "@/shared/theme/tokens";

type FormErrorProps = {
  message: string;
};

export function FormError({ message }: FormErrorProps) {
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={styles.errorBanner}
    >
      <CircleAlert
        color={colors.danger}
        size={iconSizes.xs}
        strokeWidth={2}
      />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  errorBanner: {
    padding: padding.compact,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  errorText: {
    flex: 1,
    color: colors.danger,
    fontFamily: typography.fontFamily.body.regular,
    fontSize: typography.fontSize.sm,
  },
});
