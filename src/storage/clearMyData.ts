import { clearLoadedFonts } from '../fonts/loadedFonts';
import { forgetSections } from './remembered';

/** Clears data kept outside the remembered sections, such as in IndexedDB. Add to this list. */
const otherStores: (() => Promise<void>)[] = [clearLoadedFonts];

/** Removes everything stored on this device. Rejects if any of it couldn't be removed. */
export async function clearMyData() {
  const results = await Promise.allSettled([
    (async () => forgetSections())(),
    ...otherStores.map((clear) => clear()),
  ]);
  if (results.some(({ status }) => status === 'rejected')) {
    throw new Error('Some data couldn’t be removed.');
  }
}
