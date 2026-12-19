/** The tables of a TTF or OTF file, by tag, such as `OS/2`. */
export type FontTables = Map<string, DataView>;

/**
 * Finds the tables in a font file. Returns undefined if some of them reach past the end of the
 * file, so part of it is missing.
 */
export function readFontTables(bytes: Uint8Array): FontTables | undefined {
  const file = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tables: FontTables = new Map();
  try {
    const count = file.getUint16(4);
    for (let index = 0; index < count; index++) {
      const entry = 12 + index * 16;
      const tag = String.fromCharCode(...bytes.subarray(entry, entry + 4));
      const start = file.byteOffset + file.getUint32(entry + 8);
      tables.set(tag, new DataView(file.buffer, start, file.getUint32(entry + 12)));
      if (start + tables.get(tag)!.byteLength > file.byteOffset + file.byteLength) return undefined;
    }
  } catch (error) {
    if (error instanceof RangeError) return undefined;
    throw error;
  }
  return tables;
}
