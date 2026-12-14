import { Text, View, StyleSheet } from "react-native";
import { colors, typography } from "@/shared/theme/tokens";

export default function Index() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Edit src/app/index.tsx to edit this screen.</Text>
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
  text: {
    color: colors.text,
    fontFamily: typography.fontFamily.body.regular,
    fontSize: typography.fontSize.md,
  },
});
