import {
  borderWidths,
  colors,
  iconSizes,
  padding,
  radii,
  typography,
} from "@/shared/theme/tokens";
import { Check, ChevronDown } from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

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
  const [backdropOpacity] = useState(() => new Animated.Value(0));
  const [menuOffset] = useState(() => new Animated.Value(420));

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
      Animated.spring(menuOffset, {
        toValue: 0,
        damping: 24,
        stiffness: 220,
        useNativeDriver: true,
      }),
    ]).start();
  }, [backdropOpacity, isOpen, menuOffset]);

  const openPicker = () => {
    backdropOpacity.setValue(0);
    menuOffset.setValue(420);
    setIsOpen(true);
  };

  const closePicker = () => {
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(menuOffset, {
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

  const selectOption = (option: T) => {
    onChange(option);
    closePicker();
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={openPicker}
        style={styles.trigger}
      >
        <Text style={styles.text}>{value ? getLabel(value) : placeholder}</Text>
        <ChevronDown color={colors.textMuted} size={iconSizes.md} />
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
              testID="form-select-dismiss"
            />
          </Animated.View>
          <Animated.View
            accessibilityViewIsModal
            style={[
              styles.menu,
              { transform: [{ translateY: menuOffset }] },
            ]}
          >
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
          </Animated.View>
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
    justifyContent: "center",
  },
  backdropOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.backdrop,
  },
  menu: {
    borderRadius: radii.xl,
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
