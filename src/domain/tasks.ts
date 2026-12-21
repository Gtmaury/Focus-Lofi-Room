import type { DailyTask } from "./types";

export function createTask(text: string, now = Date.now(), id = `task-${now}-${Math.random().toString(36).slice(2, 8)}`): DailyTask {
  return {
    id,
    text: text.trim(),
    completed: false,
    createdAt: now,
  };
}

export function addTask(tasks: DailyTask[], text: string, now = Date.now()): DailyTask[] {
  const trimmed = text.trim();
  if (!trimmed) return tasks;
  return [...tasks, createTask(trimmed, now)];
}

export function toggleTask(tasks: DailyTask[], id: string): DailyTask[] {
  return tasks.map((task) => (task.id === id ? { ...task, completed: !task.completed } : task));
}

export function editTask(tasks: DailyTask[], id: string, text: string): DailyTask[] {
  const trimmed = text.trim();
  if (!trimmed) return tasks;
  return tasks.map((task) => (task.id === id ? { ...task, text: trimmed } : task));
}

export function deleteTask(tasks: DailyTask[], id: string): DailyTask[] {
  return tasks.filter((task) => task.id !== id);
}

export function clearCompleted(tasks: DailyTask[]): DailyTask[] {
  return tasks.filter((task) => !task.completed);
}

export function normalizeTasks(raw: unknown): DailyTask[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is DailyTask => {
      return (
        item &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.text === "string" &&
        typeof item.completed === "boolean" &&
        typeof item.createdAt === "number"
      );
    })
    .map((item) => ({
      id: item.id,
      text: item.text,
      completed: item.completed,
      createdAt: item.createdAt,
    }));
}
