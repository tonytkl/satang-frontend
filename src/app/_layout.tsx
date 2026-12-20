import { useEffect } from "react";
import {
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
} from "@expo-google-fonts/montserrat";
import {
  Roboto_400Regular,
  Roboto_500Medium,
  Roboto_600SemiBold,
  Roboto_700Bold,
} from "@expo-google-fonts/roboto";
import { useFonts } from "expo-font";
import { Tabs } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { Provider } from "react-redux";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GluestackUIProvider } from "@/components/ui/gluestack-ui-provider";
import "@/shared/i18n";
import { MainTabBar } from "@/shared/components/MainTabBar";
import { BackgroundSync } from "@/features/sync/BackgroundSync";
import { colors } from "@/shared/theme/tokens";
import { store } from "@/store";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    Roboto_400Regular,
    Roboto_500Medium,
    Roboto_600SemiBold,
    Roboto_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (fontError) {
    throw fontError;
  }

  if (!fontsLoaded) {
    return null;
  }

  return (
    <Provider store={store}>
      <GluestackUIProvider mode="light">
        <SafeAreaProvider>
          <BackgroundSync />
          <Tabs
            tabBar={(props) => <MainTabBar {...props} />}
            screenOptions={{
              headerShown: false,
              tabBarHideOnKeyboard: true,
              sceneStyle: { backgroundColor: colors.background },
            }}
          >
            <Tabs.Screen name="index" options={{ title: "Home" }} />
            <Tabs.Screen name="dashboard" options={{ title: "Dashboard" }} />
            <Tabs.Screen name="add" options={{ title: "Add transaction" }} />
            <Tabs.Screen name="budget" options={{ title: "Budget" }} />
            <Tabs.Screen name="more" options={{ title: "More" }} />
            <Tabs.Screen name="wallets" options={{ href: null }} />
            <Tabs.Screen name="categories" options={{ href: null }} />
          </Tabs>
        </SafeAreaProvider>
      </GluestackUIProvider>
    </Provider>
  );
}
