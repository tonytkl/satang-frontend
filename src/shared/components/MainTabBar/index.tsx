import type { BottomTabBarProps } from "expo-router/tabs";
import { router } from "expo-router";
import { Button, ButtonText } from "@/components/ui/button";
import {
  ChartPie,
  Ellipsis,
  House,
  PiggyBank,
  Plus,
} from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, iconSizes, typography } from "@/shared/theme/tokens";

const navItems = [
  { route: "index", label: "Home", Icon: House },
  { route: "dashboard", label: "Dashboard", Icon: ChartPie },
  { route: "budget", label: "Budget", Icon: PiggyBank },
  { route: "more", label: "More", Icon: Ellipsis },
] as const;

export function MainTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: BottomTabBarProps) {
  return (
    <SafeAreaView edges={["bottom"]} style={styles.safeArea}>
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const item = navItems.find((navItem) => navItem.route === route.name);
          if (!item) {
            return null;
          }

          const focused = state.index === index;
          const { options } = descriptors[route.key];
          const color = focused ? colors.primary : colors.textMuted;
          const onPress = () => {
            const event = emitter.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });

            if (!focused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          const Icon = item.Icon;
          const tabButton = (
            <Button
              accessibilityLabel={options.tabBarAccessibilityLabel ?? item.label}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              role="tab"
              onLongPress={() =>
                emitter.emit({ type: "tabLongPress", target: route.key })
              }
              onPress={onPress}
              style={styles.tabButton}
            >
              <View style={styles.tabContent}>
                <Icon
                  color={color}
                  size={iconSizes.md}
                  strokeWidth={focused ? 2.4 : 2}
                />
                <ButtonText
                  style={[
                    styles.label,
                    { color, fontFamily: typography.fontFamily.body.medium },
                  ]}
                >
                  {item.label}
                </ButtonText>
              </View>
            </Button>
          );

          if (route.name !== "dashboard") {
            return (
              <View key={route.key} style={styles.routeSlot}>
                {tabButton}
              </View>
            );
          }

          return (
            <View key={route.key} style={styles.routeGroup}>
              {tabButton}
              <View style={styles.actionSlot}>
                <Button
                  accessibilityLabel="Add transaction"
                  accessibilityRole="button"
                  role="button"
                  onPress={() => router.push("/add")}
                  style={styles.actionButton}
                >
                  <Plus
                    color={colors.onPrimary}
                    size={iconSizes.lg}
                    strokeWidth={2.5}
                  />
                </Button>
              </View>
            </View>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bar: {
    height: 68,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
  },
  tabButton: {
    flex: 1,
    height: 60,
    backgroundColor: "transparent",
    paddingHorizontal: 0,
    paddingVertical: 0,
    justifyContent: "center",
  },
  tabContent: {
    alignItems: "center",
    gap: 4,
  },
  label: {
    fontSize: typography.fontSize.xs,
    lineHeight: 14,
  },
  actionSlot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  routeSlot: {
    flex: 1,
  },
  routeGroup: {
    flex: 2,
    flexDirection: "row",
  },
  actionButton: {
    width: 54,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 27,
    backgroundColor: colors.primary,
  },
});
