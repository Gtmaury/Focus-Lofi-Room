import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { useFocusRoom } from "@/providers/FocusRoomProvider";
import { COZY_THEME } from "@/theme/tokens";

import { HudPanel } from "./HudPanel";

export function TaskPanel() {
  const { tasks, addDailyTask, toggleDailyTask, editDailyTask, deleteDailyTask, clearCompletedTasks } = useFocusRoom();
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  return (
    <HudPanel className="w-full">
      <View className="mb-2 flex-row items-center justify-between">
        <Text className="font-mono text-sm uppercase" style={{ color: COZY_THEME.color.parchment }}>
          Daily tasks
        </Text>
        <Pressable testID="clear-completed" onPress={clearCompletedTasks}>
          <Text className="font-mono text-xs uppercase" style={{ color: COZY_THEME.color.sand }}>
            Clear completed
          </Text>
        </Pressable>
      </View>
      <View className="mb-2 flex-row gap-2">
        <TextInput
          testID="task-input"
          value={draft}
          onChangeText={setDraft}
          placeholder="Add a focus task"
          placeholderTextColor={COZY_THEME.color.sand}
          className="flex-1 px-2 py-2 font-mono"
          style={{
            color: COZY_THEME.color.parchment,
            backgroundColor: COZY_THEME.color.espresso,
            borderRadius: COZY_THEME.radius.control,
            borderWidth: 1,
            borderColor: COZY_THEME.color.bronzeBorder,
          }}
          onSubmitEditing={() => {
            addDailyTask(draft);
            setDraft("");
          }}
        />
        <Pressable
          testID="task-add"
          onPress={() => {
            addDailyTask(draft);
            setDraft("");
          }}
          className="px-3 py-2"
          style={{
            backgroundColor: COZY_THEME.color.amber,
            borderRadius: COZY_THEME.radius.control,
          }}
        >
          <Text className="font-mono font-bold uppercase" style={{ color: COZY_THEME.color.espresso }}>
            Add
          </Text>
        </Pressable>
      </View>
      {tasks.length === 0 ? (
        <Text className="font-mono text-xs" style={{ color: COZY_THEME.color.sand }}>
          No tasks yet. Add one to get started.
        </Text>
      ) : null}
      <ScrollView
        testID="task-list"
        style={{ maxHeight: 220 }}
        nestedScrollEnabled
        showsVerticalScrollIndicator
      >
        {tasks.map((task) => (
          <View key={task.id} testID={`task-${task.id}`} className="mb-2 flex-row items-center gap-2">
            <Pressable
              testID={`task-toggle-${task.id}`}
              onPress={() => toggleDailyTask(task.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: task.completed }}
              style={{
                width: 16,
                height: 16,
                borderRadius: 4,
                borderWidth: 1,
                borderColor: task.completed ? COZY_THEME.color.amber : COZY_THEME.color.bronzeBorderStrong,
                backgroundColor: task.completed ? COZY_THEME.color.amber : COZY_THEME.color.walnutDark,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {task.completed ? (
                <Text style={{ color: COZY_THEME.color.espresso, fontSize: 10, fontWeight: "700" }}>✓</Text>
              ) : null}
            </Pressable>
            {editingId === task.id ? (
              <TextInput
                testID={`task-edit-${task.id}`}
                value={editingText}
                onChangeText={(value) => {
                  setEditingText(value);
                  editDailyTask(task.id, value);
                }}
                onBlur={() => {
                  editDailyTask(task.id, editingText);
                  setEditingId(null);
                }}
                onSubmitEditing={() => {
                  editDailyTask(task.id, editingText);
                  setEditingId(null);
                }}
                className="flex-1 px-2 py-1 font-mono"
                style={{
                  color: COZY_THEME.color.parchment,
                  backgroundColor: COZY_THEME.color.espresso,
                  borderRadius: COZY_THEME.radius.control,
                  borderWidth: 1,
                  borderColor: COZY_THEME.color.bronzeBorder,
                }}
              />
            ) : (
              <Pressable
                className="flex-1"
                onPress={() => {
                  setEditingId(task.id);
                  setEditingText(task.text);
                }}
              >
                <Text
                  testID={`task-text-${task.id}`}
                  className={`font-mono text-sm ${task.completed ? "line-through" : ""}`}
                  style={{ color: task.completed ? COZY_THEME.color.sand : COZY_THEME.color.parchment }}
                >
                  {task.text}
                </Text>
              </Pressable>
            )}
            <Pressable
              testID={`task-edit-btn-${task.id}`}
              onPress={() => {
                setEditingId(task.id);
                setEditingText(task.text);
              }}
            >
              <Text className="font-mono text-xs" style={{ color: COZY_THEME.color.sand }}>
                Edit
              </Text>
            </Pressable>
            <Pressable testID={`task-delete-${task.id}`} onPress={() => deleteDailyTask(task.id)}>
              <Text className="font-mono text-xs" style={{ color: COZY_THEME.color.terracotta }}>
                Delete
              </Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </HudPanel>
  );
}
