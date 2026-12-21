import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { useFocusRoom } from "@/providers/FocusRoomProvider";

import { HudPanel } from "./HudPanel";

export function TaskPanel() {
  const { scene, tasks, addDailyTask, toggleDailyTask, editDailyTask, deleteDailyTask, clearCompletedTasks } =
    useFocusRoom();
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  return (
    <HudPanel accentColor={scene.accentColor} className="w-full">
      <View className="mb-2 flex-row items-center justify-between">
        <Text className="font-mono text-sm text-[#d7ffe8]">Daily tasks</Text>
        <Pressable testID="clear-completed" onPress={clearCompletedTasks}>
          <Text className="text-xs text-slate-300">Clear completed</Text>
        </Pressable>
      </View>
      <View className="mb-2 flex-row gap-2">
        <TextInput
          testID="task-input"
          value={draft}
          onChangeText={setDraft}
          placeholder="Add a focus task"
          placeholderTextColor="#94a3b8"
          className="flex-1 rounded-md border border-white/20 px-2 py-2 text-white"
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
          className="rounded-md px-3 py-2"
          style={{ backgroundColor: scene.accentColor }}
        >
          <Text className="font-semibold text-slate-950">Add</Text>
        </Pressable>
      </View>
      {tasks.length === 0 ? <Text className="text-xs text-slate-400">No tasks yet. Add one to get started.</Text> : null}
      {tasks.map((task) => (
        <View key={task.id} testID={`task-${task.id}`} className="mb-2 flex-row items-center gap-2">
          <Pressable testID={`task-toggle-${task.id}`} onPress={() => toggleDailyTask(task.id)}>
            <Text className="text-white">{task.completed ? "☑" : "☐"}</Text>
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
              className="flex-1 rounded-md border border-white/20 px-2 py-1 text-white"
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
                className={`text-sm ${task.completed ? "text-slate-400 line-through" : "text-white"}`}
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
            <Text className="text-xs text-slate-300">Edit</Text>
          </Pressable>
          <Pressable testID={`task-delete-${task.id}`} onPress={() => deleteDailyTask(task.id)}>
            <Text className="text-xs text-rose-300">Delete</Text>
          </Pressable>
        </View>
      ))}
    </HudPanel>
  );
}
