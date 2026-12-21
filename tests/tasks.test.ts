import { describe, expect, it } from "vitest";

import { addTask, clearCompleted, deleteTask, editTask, toggleTask } from "../src/domain/tasks";
import { createMemoryStore } from "../src/storage/adapter";
import { loadTasks, persistTasks } from "../src/storage/persist";

describe("daily task CRUD persistence", () => {
  it("adds, completes, edits, deletes, persists, and clears completed tasks", async () => {
    const store = createMemoryStore();
    let tasks = addTask([], "Write outline", 1);
    tasks = addTask(tasks, "Review notes", 2);
    tasks = addTask(tasks, "Ship MVP", 3);
    expect(tasks).toHaveLength(3);

    tasks = toggleTask(tasks, tasks[0].id);
    tasks = editTask(tasks, tasks[1].id, "Review chapter notes");
    tasks = deleteTask(tasks, tasks[2].id);
    expect(tasks.map((task) => task.text)).toEqual(["Write outline", "Review chapter notes"]);
    expect(tasks[0].completed).toBe(true);

    await persistTasks(store, tasks);
    const restored = await loadTasks(store);
    expect(restored).toHaveLength(2);
    expect(restored[1].text).toBe("Review chapter notes");

    const cleared = clearCompleted(restored);
    expect(cleared).toHaveLength(1);
    expect(cleared[0].text).toBe("Review chapter notes");
  });
});
