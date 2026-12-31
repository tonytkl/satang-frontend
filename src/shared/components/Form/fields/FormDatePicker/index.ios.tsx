import { DatePicker, Host } from "@expo/ui/swift-ui";
import type { FormDatePickerProps } from "@/shared/components/Form/fields/FormDatePicker";
import { datePickerStyle } from "@expo/ui/swift-ui/modifiers";
import { CalendarDays, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  borderWidths,
  colors,
  iconSizes,
  padding,
  radii,
  spacing,
  typography,
} from "@/shared/theme/tokens";
import {
  formatLocalDate,
  parseLocalDate,
} from "@/features/transaction/constants";

export function FormDatePicker({
  accessibilityLabel,
  dismissLabel = "Close picker",
  value,
  onChange,
}: FormDatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [backdropOpacity] = useState(() => new Animated.Value(0));
  const [sheetOffset] = useState(() => new Animated.Value(420));
  const displayDate = parseLocalDate(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.spring(sheetOffset, {
        toValue: 0,
        damping: 24,
        stiffness: 220,
        useNativeDriver: true,
      }),
    ]).start();
  }, [backdropOpacity, isOpen, sheetOffset]);

  const openPicker = () => {
    backdropOpacity.setValue(0);
    sheetOffset.setValue(420);
    setIsOpen(true);
  };

  const closePicker = () => {
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(sheetOffset, {
        toValue: 420,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) {
        setIsOpen(false);
      }
    });
  };

  return (
    <>
      <Pressable
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        accessibilityValue={{ text: displayDate }}
        onPress={openPicker}
        style={styles.trigger}
      >
        <Text style={styles.value}>{displayDate}</Text>
        <CalendarDays
          color={colors.textMuted}
          size={iconSizes.md}
        />
      </Pressable>
      <Modal
        animationType="none"
        onRequestClose={closePicker}
        transparent
        visible={isOpen}
      >
        <View style={styles.backdrop}>
          <Animated.View
            style={[
              styles.backdropOverlay,
              { opacity: backdropOpacity },
            ]}
          >
            <Pressable
              accessibilityLabel={dismissLabel}
              accessibilityRole="button"
              onPress={closePicker}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <Animated.View
            accessibilityViewIsModal
            style={[
              styles.sheet,
              { transform: [{ translateY: sheetOffset }] },
            ]}
          >
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{accessibilityLabel}</Text>
              <Pressable
                accessibilityLabel={dismissLabel}
                accessibilityRole="button"
                onPress={closePicker}
                style={styles.closeButton}
              >
                <X color={colors.text} size={iconSizes.sm} />
              </Pressable>
            </View>
            <Host style={styles.picker}>
              <DatePicker
                displayedComponents={["date"]}
                modifiers={[datePickerStyle("graphical")]}
                onDateChange={(date) => onChange(formatLocalDate(date))}
                selection={parseLocalDate(value)}
                title=""
              />
            </Host>
          </Animated.View>
        </View>
      </Modal>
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
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdropOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.backdrop,
  },
  sheet: {
    paddingHorizontal: padding.screenHorizontal,
    paddingBottom: padding.screenVertical,
    paddingTop: spacing.md,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    backgroundColor: colors.surface,
  },
  sheetHeader: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sheetTitle: {
    color: colors.text,
    fontFamily: typography.fontFamily.body.semibold,
    fontSize: typography.fontSize.lg,
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  picker: {
    height: 360,
  },
});
