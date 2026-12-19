import { useEffect, useState } from 'react';
import type { BundledFont } from './bundledFonts';
import type { LoadedFont } from './loadedFonts';
import { openFont, type AddressFont } from './openFont';

interface FontState {
  /** The last font that was opened, which is kept while another one opens. */
  font: AddressFont | undefined;
  /** Whether `font` is the one asked for. `failed` means it couldn't be opened. */
  status: 'loading' | 'ready' | 'failed';
  tryAgain: () => void;
}

/** Opens a font for measuring, previewing and embedding. A bundled one is downloaded first. */
export function useAddressFont(chosen: BundledFont | LoadedFont | undefined): FontState {
  const [opened, setOpened] = useState<{ id: string; font: AddressFont }>();
  const [failedId, setFailedId] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const id = chosen?.id;

  useEffect(() => {
    if (!chosen) return;
    const controller = new AbortController();
    setFailedId(undefined);
    readFile(chosen, controller.signal)
      .then(openFont)
      .then((font) => {
        if (!controller.signal.aborted) setOpened({ id: chosen.id, font });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailedId(chosen.id);
      });
    return () => controller.abort();
    // The file behind an id never changes.
  }, [id, attempt]);

  return {
    font: opened?.font,
    status: !id ? 'loading' : opened?.id === id ? 'ready' : failedId === id ? 'failed' : 'loading',
    tryAgain: () => setAttempt(attempt + 1),
  };
}

async function readFile(font: BundledFont | LoadedFont, signal: AbortSignal): Promise<Uint8Array> {
  if ('bytes' in font) return font.bytes;
  const response = await fetch(font.url, { signal });
  if (!response.ok) throw new Error(`Font request failed: ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}
