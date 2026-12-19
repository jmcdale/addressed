import { useEffect, useState } from 'react';
import type { BundledFont } from './bundledFonts';
import { openFont, type AddressFont } from './openFont';

interface FontState {
  /** The last font that was loaded, which is kept while another one loads. */
  font: AddressFont | undefined;
  /** Whether `font` is the one asked for. `failed` means it couldn't be loaded. */
  status: 'loading' | 'ready' | 'failed';
  tryAgain: () => void;
}

/** Downloads a bundled font file, for measuring, previewing and embedding. */
export function useAddressFont({ url }: BundledFont): FontState {
  const [loaded, setLoaded] = useState<{ url: string; font: AddressFont }>();
  const [failedUrl, setFailedUrl] = useState<string>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setFailedUrl(undefined);
    fetch(url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Font request failed: ${response.status}`);
        return response.arrayBuffer();
      })
      .then((buffer) => openFont(new Uint8Array(buffer)))
      .then((font) => {
        if (!controller.signal.aborted) setLoaded({ url, font });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailedUrl(url);
      });
    return () => controller.abort();
  }, [url, attempt]);

  return {
    font: loaded?.font,
    status: loaded?.url === url ? 'ready' : failedUrl === url ? 'failed' : 'loading',
    tryAgain: () => setAttempt(attempt + 1),
  };
}
