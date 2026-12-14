import { Text, View, StyleSheet } from "react-native";
import { colors, typography } from "@/shared/theme/tokens";

type PageTitleProps = {
  title: string;
};

export function PageTitle({ title }: PageTitleProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  title: {
    color: colors.text,
    fontFamily: typography.fontFamily.heading.semibold,
    fontSize: typography.fontSize["2xl"],
  },
});
