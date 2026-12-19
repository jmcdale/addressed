import { useCallback, useSyncExternalStore } from 'react';

/** One feature's part of what is remembered on this device. Declare it in the feature's own file. */
export interface Section<T> {
  /** Its name in the stored record. Must be unique, and must stay the same between releases. */
  key: string;
  fallback: T;
  /** Checks stored data, which could be anything. Returns undefined if it can't be used. */
  read: (stored: unknown) => T | undefined;
}

const storageKey = 'addressed';
/** Raise this if a change to the record as a whole means that older data can no longer be read. */
const version = 1;

type StoredSections = Record<string, unknown>;

let savingWorks = true;
let sections = load();
/** What each section was read as, so that a value stays the same object between renders. */
const values = new Map<string, unknown>();
const listeners = new Set<() => void>();

// Follow changes made in another tab, so this one can't bring back data that was cleared there.
window.addEventListener('storage', (event) => {
  // The key is null when everything was cleared.
  if (event.key === storageKey || event.key === null) reload();
});
// A page restored by the Back button missed those events.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) reload();
});

function load(): StoredSections {
  let text: string | null;
  try {
    text = localStorage.getItem(storageKey);
  } catch {
    savingWorks = false;
    return {};
  }
  try {
    const record = JSON.parse(text ?? 'null');
    if (record?.version === version && isObject(record.sections)) return record.sections;
  } catch {
    // Not JSON, so nothing in it can be read.
  }
  return {};
}

function reload() {
  sections = load();
  values.clear();
  notify();
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ version, sections }));
    savingWorks = true;
  } catch {
    savingWorks = false;
  }
}

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function get<T>({ key, fallback, read }: Section<T>): T {
  if (!values.has(key)) values.set(key, read(sections[key]) ?? fallback);
  return values.get(key) as T;
}

/**
 * Like useState, but remembered on this device. If the browser refuses to store it, the value
 * still lasts until the page is closed.
 */
export function useRemembered<T>(section: Section<T>): [T, (value: T) => void] {
  const value = useSyncExternalStore(subscribe, () => get(section));
  const setValue = useCallback(
    (next: T) => {
      sections[section.key] = next;
      values.set(section.key, next);
      save();
      notify();
    },
    [section],
  );
  return [value, setValue];
}

/** False when the browser refuses to store data, because storage is full or blocked. */
export function useSavingWorks(): boolean {
  return useSyncExternalStore(subscribe, () => savingWorks);
}

/** Removes every section, returning each to its fallback. */
export function forgetSections() {
  try {
    localStorage.removeItem(storageKey);
  } catch (error) {
    // If storage was already refused, nothing from this visit is in it to remove.
    if (savingWorks) throw error;
  } finally {
    reload();
  }
}

/** For checking stored data. */
export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
