/** Hands a file made on this device to the browser as a download. */
export function saveFile(contents: Blob, fileName: string) {
  const url = URL.createObjectURL(contents);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // Give the browser time to start reading the file before letting go of it.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
