import {
  borderWidths,
  colors,
  radii,
  spacing,
  typography,
} from "@/shared/theme/tokens";
import { useEffect, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";

type FormSegmentedControlProps<T extends string> = {
  options: readonly T[];
  value: T;
  getLabel: (value: T) => string;
  onChange: (value: T) => void;
};

export function FormSegmentedControl<T extends string>({
  options,
  value,
  getLabel,
  onChange,
}: FormSegmentedControlProps<T>) {
  const [contentWidth, setContentWidth] = useState(0);
  const [selectionIndex] = useState(() => new Animated.Value(0));
  const selectedIndex = Math.max(0, options.indexOf(value));
  const indicatorWidth =
    options.length > 0 ? contentWidth / options.length : 0;

  useEffect(() => {
    Animated.timing(selectionIndex, {
      toValue: selectedIndex,
      duration: 100,
      useNativeDriver: false,
    }).start();
  }, [selectedIndex, selectionIndex]);

  return (
    <View
      onLayout={(event) =>
        setContentWidth(event.nativeEvent.layout.width - spacing.xs * 2)
      }
      style={styles.segmented}
    >
      <Animated.View
        style={[
          styles.selectionIndicator,
          {
            width: indicatorWidth,
            left: selectionIndex.interpolate({
              inputRange: [0, Math.max(1, options.length - 1)],
              outputRange: [
                spacing.xs,
                spacing.xs +
                  Math.max(1, options.length - 1) * indicatorWidth,
              ],
            }),
          },
        ]}
        testID="segmented-selection-indicator"
      />
      {options.map((option) => {
        return (
          <SegmentedOption
            getLabel={getLabel}
            key={option}
            onChange={onChange}
            option={option}
            selected={option === value}
          />
        );
      })}
    </View>
  );
}

type SegmentedOptionProps<T extends string> = {
  option: T;
  selected: boolean;
  getLabel: (value: T) => string;
  onChange: (value: T) => void;
};

function SegmentedOption<T extends string>({
  option,
  selected,
  getLabel,
  onChange,
}: SegmentedOptionProps<T>) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => onChange(option)}
      style={styles.segment}
    >
      <Text
        style={[styles.segmentText, selected && styles.segmentTextSelected]}
      >
        {getLabel(option)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  segmented: {
    flexDirection: "row",
    padding: spacing.xs,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
  },
  segment: {
    flex: 1,
    minHeight: 42,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  selectionIndicator: {
    position: "absolute",
    top: spacing.xs,
    bottom: spacing.xs,
    left: spacing.xs,
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    borderWidth: borderWidths.thin,
    borderColor: colors.border,
  },
  segmentText: {
    color: colors.textMuted,
    fontFamily: typography.fontFamily.body.medium,
    fontSize: typography.fontSize.xs,
    zIndex: 1,
  },
  segmentTextSelected: {
    color: colors.primary,
  },
});
