import { useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Which lessons a user has answered, and whether the answer was right. Kept on
 * this phone only, by user, so another account on the same phone never sees it.
 * Each answer feeds the FinScore "Financial Learning" part.
 */
export interface LessonResult {
  completed: boolean;
  /** 100 for a right answer, 0 for a wrong one. */
  score: number;
}

export type LessonResults = Record<string, LessonResult>;

interface Book {
  results: LessonResults;
  loaded: boolean;
}

const keyFor = (uid: string | null) => `finstreak:lessons:${uid ?? 'signed-out'}`;

const books = new Map<string, Book>();
const loading = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const EMPTY: Book = { results: {}, loaded: false };

function bookFor(uid: string | null): Book {
  return books.get(keyFor(uid)) ?? EMPTY;
}

function load(uid: string | null): Promise<void> {
  const key = keyFor(uid);
  if (books.get(key)?.loaded) return Promise.resolve();
  const pending = loading.get(key);
  if (pending) return pending;
  const next = AsyncStorage.getItem(key)
    .then((raw) => {
      books.set(key, { results: raw ? (JSON.parse(raw) as LessonResults) : {}, loaded: true });
    })
    .catch(() => {
      books.set(key, { results: {}, loaded: true });
    })
    .finally(() => {
      loading.delete(key);
      emit();
    });
  loading.set(key, next);
  return next;
}

/** The lesson answers for this user, loading them from the phone the first time. */
export function useLessonResults(uid: string | null): LessonResults {
  const book = useSyncExternalStore(subscribe, () => bookFor(uid), () => bookFor(uid));
  useEffect(() => {
    void load(uid);
  }, [uid]);
  return book.results;
}

/** The answers as they stand now, for this user. */
export function lessonResultsNow(uid: string | null): LessonResults {
  return bookFor(uid).results;
}

/** Records an answer. A right answer scores 100, a wrong one 0. */
export function recordLesson(uid: string | null, id: string, correct: boolean): void {
  const key = keyFor(uid);
  const results = { ...bookFor(uid).results, [id]: { completed: true, score: correct ? 100 : 0 } };
  books.set(key, { results, loaded: true });
  emit();
  void AsyncStorage.setItem(key, JSON.stringify(results)).catch(() => undefined);
}

/** Removes this user's lesson answers from the phone, on account deletion or erase. */
export async function clearLessons(uid: string | null): Promise<void> {
  const key = keyFor(uid);
  books.delete(key);
  emit();
  await AsyncStorage.removeItem(key).catch(() => undefined);
}
