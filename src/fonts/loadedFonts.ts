import { useSyncExternalStore } from 'react';
import { bundledFonts } from './bundledFonts';
import { checkFontFile } from './checkFontFile';
import {
  deleteAllStoredFonts,
  deleteStoredFont,
  readStoredFonts,
  reserveFontPlace,
  type FontPlace,
  type StoredFont,
} from './fontStorage';
import type { AddressFont } from './openFont';

export interface LoadedFont extends StoredFont {
  /** False if the browser refused to store it, so it only lasts until the page is closed. */
  saved: boolean;
}

interface LoadedFonts {
  /** Sorted by name. */
  fonts: LoadedFont[];
  /** False until it is known which fonts are stored on this device. */
  ready: boolean;
}

let state: LoadedFonts = { fonts: [], ready: false };
const listeners = new Set<() => void>();

function setFonts(fonts: LoadedFont[]) {
  state = { fonts: fonts.toSorted((a, b) => a.name.localeCompare(b.name)), ready: true };
  for (const listener of listeners) listener();
}

/** Storage is used by one task at a time, so that nothing is stored again while it's being cleared. */
let lastTask: Promise<unknown> = Promise.resolve();
function inTurn<T>(task: () => Promise<T>): Promise<T> {
  const result = lastTask.then(task);
  lastTask = result.catch(() => {});
  return result;
}

const refresh = () =>
  inTurn(async () => {
    // If they can't be read, a chosen font is reported as missing.
    const stored = await readStoredFonts().catch(() => []);
    const unsaved = state.fonts.filter(({ saved }) => !saved);
    setFonts([...stored.map((font) => ({ ...font, saved: true })), ...unsaved]);
  });

/** So that a font that was still loading when everything was cleared can tell. */
let timesCleared = 0;

// Other open tabs follow along, as they do with everything else that is remembered.
const otherTabs = new BroadcastChannel('addressed-fonts');
otherTabs.onmessage = ({ data }) => {
  if (data === 'cleared') {
    timesCleared += 1;
    setFonts([]);
  }
  void refresh();
};
window.addEventListener('pageshow', (event) => {
  if (event.persisted) void refresh();
});
void refresh();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useLoadedFonts = (): LoadedFonts => useSyncExternalStore(subscribe, () => state);

/**
 * Keeps a font file on this device. Rejects with `UnusableFont` if it can't be used. Resolves to
 * undefined, and keeps nothing, if the user's data was cleared meanwhile in this tab or another.
 */
export async function loadFont(file: File): Promise<LoadedFont | undefined> {
  const before = timesCleared;
  // Undefined if the browser doesn't allow storage.
  const place = await reserveFontPlace().catch(() => undefined);
  const wasCleared = () => timesCleared !== before || place?.deleted;
  try {
    const checked = await checkFontFile(file);
    return await inTurn(() => keepFont(file, checked, place, wasCleared));
  } finally {
    place?.close();
  }
}

async function keepFont(
  file: File,
  { bytes, fullName }: AddressFont,
  place: FontPlace | undefined,
  wasCleared: () => boolean | undefined,
): Promise<LoadedFont | undefined> {
  if (wasCleared()) return undefined;
  const same = state.fonts.find((font) => haveSameBytes(font.bytes, bytes));
  if (same) return same;
  const font = {
    id: crypto.randomUUID(),
    name: unusedName(fullName ?? file.name.replace(/\.[^.]*$/, '')),
    bytes,
  };
  const saved = await (place?.store(font) ?? Promise.reject()).then(
    () => true,
    () => false,
  );
  if (wasCleared()) return undefined;
  const loaded = { ...font, saved };
  setFonts([...state.fonts, loaded]);
  if (saved) otherTabs.postMessage('changed');
  return loaded;
}

/** Rejects, and keeps the font, if it couldn't be removed from this device. */
export const removeFont = ({ id, saved }: LoadedFont): Promise<void> =>
  inTurn(async () => {
    if (saved) await deleteStoredFont(id);
    setFonts(state.fonts.filter((font) => font.id !== id));
    otherTabs.postMessage('changed');
  });

/** Resolves once no loaded font is left on this device. */
export const clearLoadedFonts = (): Promise<void> =>
  inTurn(async () => {
    timesCleared += 1;
    await deleteAllStoredFonts();
    setFonts([]);
    otherTabs.postMessage('cleared');
  });

/** Different files can give the same name, so number the later ones. */
function unusedName(name: string): string {
  const taken = new Set([...bundledFonts, ...state.fonts].map((font) => font.name));
  let result = name;
  for (let number = 2; taken.has(result); number++) result = `${name} (${number})`;
  return result;
}

function haveSameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, index) => byte === b[index]);
}
