import "../global.css";

import { Stack } from "expo-router";
import { NavigationBar } from "expo-navigation-bar";
import { StatusBar } from "expo-status-bar";
import { Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { FocusRoomProvider } from "@/providers/FocusRoomProvider";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: "#1B1512" }}>
      <SafeAreaProvider>
        <FocusRoomProvider>
          <StatusBar style="light" {...(Platform.OS === "android" ? ({ translucent: true } as object) : null)} />
          {Platform.OS === "android" ? <NavigationBar style="light" /> : null}
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#1B1512" } }} />
        </FocusRoomProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
