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
  isValidLocalDate,
} from "@/features/transaction/constants";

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
        accessibilityValue={{ text: value }}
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
            initialDate={
              isValidLocalDate(value)
                ? `${value}T00:00:00.000Z`
                : new Date().toISOString()
            }
            onDateSelected={(date) => {
              onChange(date.toISOString().slice(0, 10));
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
