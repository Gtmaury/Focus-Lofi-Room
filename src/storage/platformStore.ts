import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

import type { KeyValueStore } from "./adapter";

const webStore: KeyValueStore = {
  async getItem(key) {
    if (typeof localStorage === "undefined") return null;
    return localStorage.getItem(key);
  },
  async setItem(key, value) {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(key, value);
  },
  async removeItem(key) {
    if (typeof localStorage === "undefined") return;
    localStorage.removeItem(key);
  },
};

const nativeStore: KeyValueStore = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
};

export const platformStore: KeyValueStore = Platform.OS === "web" ? webStore : nativeStore;
