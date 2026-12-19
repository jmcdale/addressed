import { isObject } from '../storage/remembered';

/** A font file the user loaded. */
export interface StoredFont {
  id: string;
  name: string;
  bytes: Uint8Array;
}

const databaseName = 'addressed-fonts';
/** Raise this if fonts are stored in another way, and move the old ones in `onupgradeneeded`. */
const version = 1;
const storeName = 'fonts';

/** Rejects if the browser doesn't allow storage, or if it is full. */
function finished<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function useStore<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const opening = indexedDB.open(databaseName, version);
  opening.onupgradeneeded = () => opening.result.createObjectStore(storeName, { keyPath: 'id' });
  const database = await finished(opening);
  try {
    const transaction = database.transaction(storeName, mode);
    const done = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
    const [result] = await Promise.all([finished(action(transaction.objectStore(storeName))), done]);
    return result;
  } finally {
    // An open database can't be deleted, not even by another tab.
    database.close();
  }
}

/** Leaves out anything that can't be read. */
export async function readStoredFonts(): Promise<StoredFont[]> {
  const stored: unknown[] = await useStore('readonly', (store) => store.getAll());
  return stored.flatMap((font) => {
    if (!isObject(font)) return [];
    const { id, name, bytes } = font;
    return typeof id === 'string' && typeof name === 'string' && bytes instanceof Uint8Array
      ? [{ id, name, bytes }]
      : [];
  });
}

export const storeFont = async (font: StoredFont) => {
  await useStore('readwrite', (store) => store.put(font));
};

export const deleteStoredFont = (id: string) => useStore('readwrite', (store) => store.delete(id));

/** Resolves once every stored font is gone, whichever version of the app stored it. */
export async function deleteAllStoredFonts(): Promise<void> {
  try {
    await finished(indexedDB.deleteDatabase(databaseName));
  } catch (error) {
    // Where the browser allows no storage at all, there is nothing to delete.
    if (!isStorageForbidden(error)) throw error;
  }
}

function isStorageForbidden(error: unknown): boolean {
  return error instanceof DOMException
    ? error.name === 'SecurityError' || error.name === 'InvalidStateError'
    : !globalThis.indexedDB;
}
