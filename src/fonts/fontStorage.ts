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

function openDatabase(): Promise<IDBDatabase> {
  const opening = indexedDB.open(databaseName, version);
  opening.onupgradeneeded = () => opening.result.createObjectStore(storeName, { keyPath: 'id' });
  return finished(opening);
}

async function runIn<T>(
  database: IDBDatabase,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const transaction = database.transaction(storeName, mode);
  const done = new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
  const [result] = await Promise.all([finished(action(transaction.objectStore(storeName))), done]);
  return result;
}

async function useStore<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase();
  try {
    return await runIn(database, mode, action);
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

/** A place for one font, kept from before the font is checked until it's stored. */
export interface FontPlace {
  /** True once any tab has started to delete the stored fonts. Storing then always fails. */
  readonly deleted: boolean;
  store(font: StoredFont): Promise<void>;
  /** Always call this in the end. */
  close(): void;
}

/**
 * Reserves a place to store a font. The database stays open meanwhile, because the browser tells
 * whoever has it open before it is deleted, in whichever tab that happens.
 */
export async function reserveFontPlace(): Promise<FontPlace> {
  const database = await openDatabase();
  let deleted = false;
  database.onversionchange = () => {
    deleted = true;
    // The database can only be deleted once it's closed.
    database.close();
  };
  return {
    get deleted() {
      return deleted;
    },
    async store(font) {
      await runIn(database, 'readwrite', (store) => store.put(font));
    },
    close: () => database.close(),
  };
}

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
