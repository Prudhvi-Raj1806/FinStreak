import { useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Which lessons the user has answered, and whether the answer was right. Kept on
 * this phone only. Each answer feeds the FinScore "Financial Learning" part.
 */
export interface LessonResult {
  completed: boolean;
  /** 100 for a right answer, 0 for a wrong one. */
  score: number;
}

export type LessonResults = Record<string, LessonResult>;

const KEY = 'finstreak:lessons';

let results: LessonResults = {};
let loaded = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const snapshot = () => results;

function load(): Promise<void> {
  if (loaded) return Promise.resolve();
  if (!loading) {
    loading = AsyncStorage.getItem(KEY)
      .then((raw) => {
        results = raw ? (JSON.parse(raw) as LessonResults) : {};
      })
      .catch(() => undefined)
      .finally(() => {
        loaded = true;
        loading = null;
        emit();
      });
  }
  return loading;
}

/** The lesson answers, loading them from the phone the first time. */
export function useLessonResults(): LessonResults {
  const current = useSyncExternalStore(subscribe, snapshot, snapshot);
  useEffect(() => {
    void load();
  }, []);
  return current;
}

/** The answers as they stand now. */
export function lessonResultsNow(): LessonResults {
  return results;
}

/** Records an answer. A right answer scores 100, a wrong one 0. */
export function recordLesson(id: string, correct: boolean): void {
  results = { ...results, [id]: { completed: true, score: correct ? 100 : 0 } };
  emit();
  void AsyncStorage.setItem(KEY, JSON.stringify(results)).catch(() => undefined);
}

/** Removes every lesson answer on this phone, on sign-out or erase. */
export async function clearLessons(): Promise<void> {
  results = {};
  loaded = false;
  emit();
  await AsyncStorage.removeItem(KEY).catch(() => undefined);
}
