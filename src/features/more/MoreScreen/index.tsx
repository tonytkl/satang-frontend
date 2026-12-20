import { router } from "expo-router";
import { ChevronRight, Tags, Wallet } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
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

export function MoreScreen() {
  const { t } = useTranslation();

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.title}>{t("pageTitles.more")}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.subtitle}>{t("more.manageSubtitle")}</Text>
        <ManagerCard
          description={t("more.walletsDescription")}
          icon={
            <Wallet
              color={colors.primary}
              size={iconSizes.xl}
              strokeWidth={1.8}
            />
          }
          onPress={() => router.push("/wallets")}
          title={t("more.wallets")}
        />
        <ManagerCard
          description={t("more.categoriesDescription")}
          icon={
            <Tags
              color={colors.secondary}
              size={iconSizes.xl}
              strokeWidth={1.8}
            />
          }
          onPress={() => router.push("/categories")}
          title={t("more.categories")}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

type ManagerCardProps = {
  description: string;
  icon: React.ReactNode;
  onPress: () => void;
  title: string;
};

function ManagerCard({
  description,
  icon,
  onPress,
  title,
}: ManagerCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.managerCard,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.iconContainer}>{icon}</View>
      <View style={styles.cardText}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.cardDescription}>{description}</Text>
      </View>
      <ChevronRight
        color={colors.textMuted}
        size={iconSizes.md}
        strokeWidth={2}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    minHeight: 72,
    paddingHorizontal: padding.screenHorizontal,
    paddingBottom: spacing.md,
    paddingTop: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    color: colors.text,
    fontFamily: typography.fontFamily.heading.semibold,
    fontSize: typography.fontSize["2xl"],
    lineHeight: typography.fontSize["2xl"] * typography.lineHeight.tight,
  },
  content: {
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    gap: layout.itemGap,
    paddingHorizontal: padding.screenHorizontal,
    paddingBottom: padding.screenVertical,
  },
  subtitle: {
    color: colors.textSecondary,
    fontFamily: typography.fontFamily.body.regular,
    fontSize: typography.fontSize.md,
    lineHeight: typography.fontSize.md * typography.lineHeight.normal,
    marginBottom: spacing.sm,
  },
  managerCard: {
    minHeight: 100,
    padding: padding.card,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    gap: layout.itemGap,
  },
  cardPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  iconContainer: {
    width: 52,
    height: 52,
    borderRadius: radii.md,
    backgroundColor: colors.highlight,
    alignItems: "center",
    justifyContent: "center",
  },
  cardText: {
    flex: 1,
    gap: spacing.xs,
  },
  cardTitle: {
    color: colors.text,
    fontFamily: typography.fontFamily.heading.semibold,
    fontSize: typography.fontSize.lg,
  },
  cardDescription: {
    color: colors.textMuted,
    fontFamily: typography.fontFamily.body.regular,
    fontSize: typography.fontSize.sm,
    lineHeight: typography.fontSize.sm * typography.lineHeight.normal,
  },
});
