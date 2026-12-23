import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { CloseButton } from "@/components/ScenesSheet";
import { firstIncompleteTask } from "@/domain/ui";
import { useFocusRoom } from "@/providers/FocusRoomProvider";
import { glassSurface } from "@/theme/glass";
import type { SceneTheme } from "@/theme/scenePalettes";
import { COZY_DOCK_THEME } from "@/theme/tokens";

export function TasksSheet({
  theme,
  maxHeight,
  onClose,
}: {
  theme: SceneTheme;
  maxHeight: number;
  onClose: () => void;
}) {
  const room = useFocusRoom();
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const completed = room.tasks.filter((task) => task.completed).length;
  const activeTask = firstIncompleteTask(room.tasks);

  function submit() {
    room.addDailyTask(draft);
    setDraft("");
  }

  return (
    <View testID="popover-tasks" style={[glassSurface(theme, 28), { padding: 16, maxHeight, overflow: "hidden" }]}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ color: COZY_DOCK_THEME.textPrimary, fontWeight: "700", fontSize: 18 }}>{room.t("focusTasks")}</Text>
          <View
            testID="task-progress"
            style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: theme.accentFill, borderWidth: 1, borderColor: theme.accentBorder }}
          >
            <Text style={{ color: theme.accent, fontSize: 10, fontWeight: "700" }}>
              {completed} / {room.tasks.length} {room.t("doneCount")}
            </Text>
          </View>
        </View>
        <CloseButton theme={theme} onPress={onClose} label={room.t("close")} />
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <TextInput
          testID="task-input"
          value={draft}
          onChangeText={setDraft}
          placeholder={room.t("addTaskPlaceholder")}
          placeholderTextColor={COZY_DOCK_THEME.textMuted}
          onSubmitEditing={submit}
          style={{
            flex: 1,
            minHeight: 46,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: COZY_DOCK_THEME.borderBronze,
            backgroundColor: "rgba(14, 10, 9, 0.55)",
            paddingHorizontal: 16,
            color: COZY_DOCK_THEME.textPrimary,
          }}
        />
        <Pressable
          testID="task-add"
          accessibilityLabel={room.t("add")}
          onPress={submit}
          style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: theme.accent, alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name="add" size={22} color={theme.onAccent} />
        </Pressable>
      </View>

      {room.tasks.length === 0 ? (
        <Text style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 13 }}>{room.t("noTasks")}</Text>
      ) : (
        <ScrollView testID="task-list" nestedScrollEnabled style={{ maxHeight: 250, flexShrink: 1 }} showsVerticalScrollIndicator={false}>
          {room.tasks.map((task) => {
            const focused = task.id === activeTask?.id && !task.completed;
            return (
              <View
                key={task.id}
                testID={`task-${task.id}`}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  marginBottom: 8,
                  borderRadius: 14,
                  paddingRight: 4,
                  backgroundColor: focused ? theme.accentFill : "rgba(14, 10, 9, 0.35)",
                  borderLeftWidth: focused ? 3 : 0,
                  borderLeftColor: theme.accent,
                }}
              >
                <Pressable
                  testID={`task-toggle-${task.id}`}
                  accessibilityLabel={task.text}
                  onPress={() => room.toggleDailyTask(task.id)}
                  style={{
                    width: 44,
                    height: 44,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 7,
                      borderWidth: 1.5,
                      borderColor: task.completed ? theme.accent : COZY_DOCK_THEME.borderBronze,
                      backgroundColor: task.completed ? theme.accent : "transparent",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {task.completed ? <Ionicons name="checkmark" size={14} color={theme.onAccent} /> : null}
                  </View>
                </Pressable>
                {editingId === task.id ? (
                  <TextInput
                    testID={`task-edit-${task.id}`}
                    value={editingText}
                    onChangeText={(value) => {
                      setEditingText(value);
                      room.editDailyTask(task.id, value);
                    }}
                    onBlur={() => setEditingId(null)}
                    style={{ flex: 1, minHeight: 40, color: COZY_DOCK_THEME.textPrimary }}
                  />
                ) : (
                  <Pressable
                    testID={`task-edit-btn-${task.id}`}
                    onPress={() => {
                      setEditingId(task.id);
                      setEditingText(task.text);
                    }}
                    style={{ flex: 1, minHeight: 44, justifyContent: "center" }}
                  >
                    <Text
                      testID={`task-text-${task.id}`}
                      style={{
                        color: task.completed ? COZY_DOCK_THEME.textMuted : COZY_DOCK_THEME.textPrimary,
                        textDecorationLine: task.completed ? "line-through" : "none",
                        fontSize: 13,
                      }}
                    >
                      {task.text}
                    </Text>
                  </Pressable>
                )}
                <Pressable
                  testID={`task-delete-${task.id}`}
                  accessibilityLabel={room.t("delete")}
                  onPress={() => room.deleteDailyTask(task.id)}
                  style={{ width: 40, height: 44, alignItems: "center", justifyContent: "center" }}
                >
                  <Ionicons name="close" size={16} color={COZY_DOCK_THEME.textMuted} />
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
      )}

      {completed > 0 ? (
        <Pressable testID="clear-completed" onPress={room.clearCompletedTasks} style={{ minHeight: 40, justifyContent: "center" }}>
          <Text style={{ color: COZY_DOCK_THEME.textMuted, fontSize: 12 }}>{room.t("clearCompleted")}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
