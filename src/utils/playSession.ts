import { useEffect, useRef } from 'react';
import { getSavedToken } from '../api';
import { createClientEventId } from './attemptQueue';

export function readPlayDraft<T>(key: string): Partial<T> {
  try {
    return JSON.parse(sessionStorage.getItem(key) || '{}') || {};
  } catch {
    return {};
  }
}

export function persistPlayDraft(key: string, value: unknown) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Gameplay remains available if browser storage is full or unavailable.
  }
}

type StageEvent = 'stage_start' | 'stage_abandon' | 'question_wrong' | 'retry_pass';

export function useStageEvents(profileId: number | undefined, stageId: string, sessionId: string, questionIndex: number, complete: boolean, draftKey: string) {
  const latest = useRef({questionIndex, complete});
  latest.current = {questionIndex, complete};
  function emit(type: StageEvent, index = latest.current.questionIndex) {
    const token = getSavedToken();
    if (!profileId || !token) return;
    const eventId = type === 'stage_start' ? sessionId + '-start' : createClientEventId();
    void fetch('/api/telemetry', {
      method: 'POST', keepalive: true,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token, 'X-Profile-Id': String(profileId) },
      body: JSON.stringify({ type, eventId, sessionId, stageId, questionIndex: index }),
    }).catch(() => {});
  }
  const cleanup = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    clearTimeout(cleanup.current);
    emit('stage_start');
    return () => {
      // Defer until after React StrictMode's effect replay.
      cleanup.current = setTimeout(() => {
        if (!latest.current.complete) emit('stage_abandon');
        persistPlayDraft(draftKey, null);
      }, 0);
    };
  }, [sessionId, draftKey]);
  return emit;
}
