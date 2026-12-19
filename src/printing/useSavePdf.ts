import { useState } from 'react';
import type { LayoutResult } from '../core/layout';
import type { AddressFont } from '../fonts/openFont';
import { savePdf } from './savePdf';

export const SAVE_FAILED = 'The PDF couldn’t be created. Check your connection, then try again.';

/** Saves one PDF at a time, and says how it went. */
export function useSavePdf() {
  const [status, setStatus] = useState<'idle' | 'working' | 'failed'>('idle');

  async function save(layout: LayoutResult, font: AddressFont, fileName: string) {
    if (status === 'working') return;
    setStatus('working');
    try {
      await savePdf(layout, font, fileName);
      setStatus('idle');
    } catch {
      setStatus('failed');
    }
  }

  return { status, save };
}
