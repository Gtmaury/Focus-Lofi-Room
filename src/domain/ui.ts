export type DockPopover = "scenes" | "mixer" | "tasks" | "support";

export function toggleDockPopover(current: DockPopover | null, next: DockPopover): DockPopover | null {
  return current === next ? null : next;
}

export function firstIncompleteTask<T extends { completed: boolean }>(tasks: T[]): T | null {
  return tasks.find((task) => !task.completed) ?? null;
}
