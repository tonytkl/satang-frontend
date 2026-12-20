import { StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { colors, typography } from "@/shared/theme/tokens";

export default function WebRootLayout() {
  return (
    <SafeAreaProvider>
      <View style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.title}>App not available currently</Text>
          <Text style={styles.message}>
            Please use the mobile app on iOS or Android.
          </Text>
        </View>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 560,
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 32,
  },
  title: {
    color: colors.text,
    fontSize: typography.fontSize["2xl"],
    fontWeight: typography.fontWeight.bold,
    textAlign: "center",
  },
  message: {
    color: colors.textSecondary,
    fontSize: typography.fontSize.md,
    lineHeight: 24,
    marginTop: 12,
    textAlign: "center",
  },
});
