const maxMegabytes = 5;

/** Its message is for the user to read. */
export class UnreadableFile extends Error {}

/** Reads a text file in whichever encoding the spreadsheet program saved it. */
export async function readFile(file: File): Promise<string> {
  if (file.size > maxMegabytes * 1024 * 1024) {
    throw new UnreadableFile(`“${file.name}” is larger than ${maxMegabytes} MB, which is too big for a list of addresses.`);
  }
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    throw new UnreadableFile(`“${file.name}” couldn’t be opened. Choose a CSV, TSV or text file.`);
  }
  const text = decode(bytes);
  // Text never contains this character, and other kinds of file nearly always do.
  if (text.includes('\0')) {
    throw new UnreadableFile(
      `“${file.name}” isn’t a text file. In your spreadsheet, save or download the list as CSV, or copy its cells and paste them here.`,
    );
  }
  return text;
}

function decode(bytes: Uint8Array): string {
  // Excel saves "Unicode Text" as UTF-16, which always starts with one of these marks.
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // Excel on Windows saves plain "CSV" in this older encoding.
    return new TextDecoder('windows-1252').decode(bytes);
  }
}
