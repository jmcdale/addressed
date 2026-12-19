import { useEffect, useState } from 'react';
import type { BundledFont } from './bundledFonts';
import { openFont, type AddressFont } from './openFont';

type FontState =
  | { status: 'loading' }
  | { status: 'ready'; font: AddressFont }
  | { status: 'failed' };

/** Reads a bundled font file, for measuring, previewing and embedding. */
export function useAddressFont({ url }: BundledFont): FontState {
  const [state, setState] = useState<FontState>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    fetch(url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Font request failed: ${response.status}`);
        return response.arrayBuffer();
      })
      .then((buffer) => {
        const font = openFont(new Uint8Array(buffer));
        if (!controller.signal.aborted) setState({ status: 'ready', font });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'failed' });
      });
    return () => controller.abort();
  }, [url]);

  return state;
}
