/**
 * Makes pasted text printable: accents become single characters, and characters nobody can see
 * go. Fonts lack both, so either would cause a warning that the user couldn't make sense of.
 */
export function cleanText(text: string): string {
  return (
    text
      // Every kind of line break, including the ones Word and Excel use within a paragraph or cell.
      .replace(/\r\n?|[\v\f\u0085\u2028\u2029]/g, '\n')
      // Every width of space.
      .replace(/[^\S\n\t]/g, ' ')
      // Soft hyphens, zero-width spaces, byte order marks, direction marks and the like.
      .replace(/\p{Default_Ignorable_Code_Point}|(?![\n\t])\p{Cc}/gu, '')
      .normalize('NFC')
  );
}
