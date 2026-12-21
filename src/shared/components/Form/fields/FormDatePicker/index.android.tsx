import { DatePickerDialog, Host } from "@expo/ui/jetpack-compose";
import { CalendarDays } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import type { FormDatePickerProps } from "@/shared/components/Form/fields/FormDatePicker";
import {
  borderWidths,
  colors,
  iconSizes,
  padding,
  radii,
  typography,
} from "@/shared/theme/tokens";
import {
  formatLocalDate,
  parseLocalDate,
} from "@/features/transaction/TransactionForm/constants";

export function FormDatePicker({
  accessibilityLabel,
  value,
  onChange,
}: FormDatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Pressable
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        onPress={() => setIsOpen(true)}
        style={styles.trigger}
      >
        <Text style={styles.value}>{value}</Text>
        <CalendarDays
          color={colors.textMuted}
          size={iconSizes.md}
        />
      </Pressable>
      {isOpen && (
        <Host>
          <DatePickerDialog
            color={colors.primary}
            initialDate={parseLocalDate(value).toISOString()}
            onDateSelected={(date) => {
              onChange(formatLocalDate(date));
              setIsOpen(false);
            }}
            onDismissRequest={() => setIsOpen(false)}
          />
        </Host>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    minHeight: 50,
    paddingHorizontal: padding.controlHorizontal,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  value: {
    color: colors.text,
    fontFamily: typography.fontFamily.body.regular,
    fontSize: typography.fontSize.md,
  },
});
