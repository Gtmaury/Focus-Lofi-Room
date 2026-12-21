import "../global.css";

import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { FocusRoomProvider } from "@/providers/FocusRoomProvider";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: "#070914" }}>
      <FocusRoomProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#070914" } }} />
      </FocusRoomProvider>
    </GestureHandlerRootView>
  );
}
