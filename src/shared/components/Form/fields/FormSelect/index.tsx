import { Check, ChevronDown } from "lucide-react-native";
import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import {
  borderWidths,
  colors,
  iconSizes,
  padding,
  radii,
  typography,
} from "@/shared/theme/tokens";

type FormSelectProps<T extends string> = {
  options: readonly T[];
  value: T;
  placeholder?: string;
  dismissLabel?: string;
  getLabel?: (value: T) => string;
  onChange: (value: T) => void;
};

export function FormSelect<T extends string>({
  options,
  value,
  placeholder,
  dismissLabel = "Close picker",
  getLabel = (option) => option,
  onChange,
}: FormSelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);

  const selectOption = (option: T) => {
    onChange(option);
    setIsOpen(false);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => setIsOpen(true)}
        style={styles.trigger}
      >
        <Text style={styles.text}>{value ? getLabel(value) : placeholder}</Text>
        <ChevronDown color={colors.textMuted} size={iconSizes.md} />
      </Pressable>
      <Modal
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}
        transparent
        visible={isOpen}
      >
        <View style={styles.backdrop}>
          <Pressable
            accessibilityLabel={dismissLabel}
            accessibilityRole="button"
            onPress={() => setIsOpen(false)}
            style={StyleSheet.absoluteFill}
            testID="form-select-dismiss"
          />
          <View accessibilityViewIsModal style={styles.menu}>
            {options.map((option) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: option === value }}
                key={option}
                onPress={() => selectOption(option)}
                style={styles.option}
              >
                <Text style={styles.text}>{getLabel(option)}</Text>
                {option === value && (
                  <Check color={colors.primary} size={iconSizes.sm} />
                )}
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    height: 50,
    paddingHorizontal: padding.controlHorizontal,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  text: {
    color: colors.text,
    fontFamily: typography.fontFamily.body.regular,
    fontSize: typography.fontSize.md,
  },
  backdrop: {
    flex: 1,
    padding: padding.screenHorizontal,
    backgroundColor: "rgba(28, 49, 68, 0.35)",
    justifyContent: "center",
  },
  menu: {
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  option: {
    minHeight: 48,
    paddingHorizontal: padding.controlHorizontal,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
});
