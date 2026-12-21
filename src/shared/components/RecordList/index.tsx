import { CircleAlert, Plus } from "lucide-react-native";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  borderWidths,
  colors,
  iconSizes,
  layout,
  padding,
  radii,
  spacing,
  typography,
} from "@/shared/theme/tokens";

type RecordListProps<T> = {
  records: T[];
  recordIcon: ReactNode;
  emptyIcon: ReactNode;
  isLoading: boolean;
  error: string | null;
  errorTitle: string;
  emptyTitle: string;
  emptyDescription: string;
  addLabel: string;
  retryLabel: string;
  getKey: (record: T) => string;
  getTitle: (record: T) => string;
  getDescription: (record: T) => string | null;
  getError?: (record: T) => string | null;
  onAdd: () => void;
  onPress?: (record: T) => void;
  onRetry: () => void;
};

export function RecordList<T>({
  records,
  recordIcon,
  emptyIcon,
  isLoading,
  error,
  errorTitle,
  emptyTitle,
  emptyDescription,
  addLabel,
  retryLabel,
  getKey,
  getTitle,
  getDescription,
  getError,
  onAdd,
  onPress,
  onRetry,
}: RecordListProps<T>) {
  if (isLoading && records.length === 0) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator
          color={colors.primary}
          size="large"
          testID="record-list-loading"
        />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerState}>
        <CircleAlert
          color={colors.danger}
          size={iconSizes["3xl"]}
          strokeWidth={1.7}
        />
        <Text style={styles.emptyTitle}>{errorTitle}</Text>
        <Text style={styles.emptyDescription}>{error}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          style={styles.retryButton}
        >
          <Text style={styles.retryButtonText}>{retryLabel}</Text>
        </Pressable>
      </View>
    );
  }

  if (records.length === 0) {
    return (
      <View style={styles.centerState}>
        <View style={styles.emptyIcon}>{emptyIcon}</View>
        <Text style={styles.emptyTitle}>{emptyTitle}</Text>
        <Text style={styles.emptyDescription}>{emptyDescription}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={onAdd}
          style={styles.primaryButton}
        >
          <Plus
            color={colors.onPrimary}
            size={iconSizes.xs}
            strokeWidth={2.5}
          />
          <Text style={styles.primaryButtonText}>{addLabel}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.listContent}>
      {records.map((record) => {
        const description = getDescription(record);
        const recordError = getError?.(record);
        return (
          <Pressable
            accessibilityRole={onPress ? "button" : undefined}
            key={getKey(record)}
            onPress={onPress ? () => onPress(record) : undefined}
            style={styles.recordRow}
          >
            <View style={styles.recordIcon}>{recordIcon}</View>
            <View style={styles.recordText}>
              <Text style={styles.recordTitle}>{getTitle(record)}</Text>
              {description && (
                <Text style={styles.recordMeta}>{description}</Text>
              )}
              {recordError && (
                <Text
                  accessibilityLiveRegion="polite"
                  style={styles.recordError}
                >
                  {recordError}
                </Text>
              )}
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  primaryButton: {
    minHeight: 50,
    paddingHorizontal: padding.controlHorizontal,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  primaryButtonText: {
    color: colors.onPrimary,
    fontFamily: typography.fontFamily.body.semibold,
    fontSize: typography.fontSize.md,
  },
  centerState: {
    flex: 1,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    paddingHorizontal: padding.screenHorizontal,
    paddingBottom: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyIcon: {
    width: 72,
    height: 72,
    marginBottom: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    color: colors.text,
    fontFamily: typography.fontFamily.heading.semibold,
    fontSize: typography.fontSize.xl,
    textAlign: "center",
  },
  emptyDescription: {
    maxWidth: 320,
    marginTop: spacing.sm,
    marginBottom: spacing["2xl"],
    color: colors.textMuted,
    fontFamily: typography.fontFamily.body.regular,
    fontSize: typography.fontSize.md,
    lineHeight: typography.fontSize.md * typography.lineHeight.normal,
    textAlign: "center",
  },
  retryButton: {
    minHeight: 44,
    paddingHorizontal: padding.controlHorizontal,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  retryButtonText: {
    color: colors.primary,
    fontFamily: typography.fontFamily.body.semibold,
    fontSize: typography.fontSize.md,
  },
  listContent: {
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    paddingHorizontal: padding.screenHorizontal,
    paddingBottom: padding.screenVertical,
    gap: layout.itemGap,
  },
  recordRow: {
    minHeight: 72,
    padding: padding.card,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    gap: layout.itemGap,
  },
  recordIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  recordText: {
    flex: 1,
    gap: spacing.xs,
  },
  recordTitle: {
    color: colors.text,
    fontFamily: typography.fontFamily.body.medium,
    fontSize: typography.fontSize.md,
  },
  recordMeta: {
    color: colors.textMuted,
    fontFamily: typography.fontFamily.body.regular,
    fontSize: typography.fontSize.sm,
  },
  recordError: {
    color: colors.danger,
    fontFamily: typography.fontFamily.body.regular,
    fontSize: typography.fontSize.sm,
  },
});
