export function fisherYates<T>(items: T[], random: () => number = Math.random): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

export function buildQueue(trackIds: string[], shuffle: boolean, currentId: string | null, random: () => number = Math.random): string[] {
  if (!shuffle) return [...trackIds];
  const shuffled = fisherYates(trackIds, random);
  if (currentId && shuffled.length > 1 && shuffled[0] === currentId) {
    const swapWith = shuffled.findIndex((id) => id !== currentId);
    if (swapWith > 0) {
      [shuffled[0], shuffled[swapWith]] = [shuffled[swapWith], shuffled[0]];
    }
  }
  return shuffled;
}

export function nextQueueId(queue: string[], currentId: string | null): string | null {
  if (queue.length === 0) return null;
  if (!currentId) return queue[0];
  const index = queue.indexOf(currentId);
  if (index < 0) return queue[0];
  return queue[(index + 1) % queue.length];
}

export function previousQueueId(queue: string[], currentId: string | null): string | null {
  if (queue.length === 0) return null;
  if (!currentId) return queue[queue.length - 1];
  const index = queue.indexOf(currentId);
  if (index < 0) return queue[queue.length - 1];
  return queue[(index - 1 + queue.length) % queue.length];
}

export function nextPlayableId(
  queue: string[],
  currentId: string | null,
  failedIds: Iterable<string>,
): string | null {
  const failed = new Set(failedIds);
  if (queue.length === 0) return null;
  let cursor = currentId;
  for (let step = 0; step < queue.length; step += 1) {
    cursor = nextQueueId(queue, cursor);
    if (cursor && !failed.has(cursor)) return cursor;
  }
  return null;
}
