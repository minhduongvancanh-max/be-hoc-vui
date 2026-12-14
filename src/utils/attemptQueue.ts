import { api } from '../api';
import { AttemptEventPayload } from '../types';

const QUEUE_KEY = 'behocvui_attempt_queue_v1';

export function createClientEventId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function readQueue(): AttemptEventPayload[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueue(items: AttemptEventPayload[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items.slice(-200)));
  } catch {
    // ignore storage quota errors
  }
}

export function getQueuedAttemptCount(): number {
  return readQueue().length;
}

export async function flushAttemptQueue(): Promise<{
  synced: number;
  lastGuessLevel?: 'normal' | 'watch' | 'likely_guessing' | 'clear_guessing';
}> {
  const queue = readQueue();
  if (queue.length === 0) return { synced: 0 };

  try {
    const res = await api.recordAttempts(queue);
    const syncedIds = new Set(res.results.map((r) => r.event.clientEventId));
    const remaining = queue.filter((item) => !syncedIds.has(item.clientEventId));
    writeQueue(remaining);
    const last = res.results[res.results.length - 1];
    return {
      synced: syncedIds.size,
      lastGuessLevel: last?.event.guessRiskLevel,
    };
  } catch {
    return { synced: 0 };
  }
}

export async function enqueueAndSyncAttempt(
  payload: AttemptEventPayload
): Promise<{
  synced: boolean;
  guessRiskLevel: 'normal' | 'watch' | 'likely_guessing' | 'clear_guessing';
}> {
  const queue = readQueue();
  if (!queue.some((q) => q.clientEventId === payload.clientEventId)) {
    queue.push(payload);
    writeQueue(queue);
  }
  const result = await flushAttemptQueue();
  return {
    synced: result.synced > 0,
    guessRiskLevel: result.lastGuessLevel || 'normal',
  };
}
