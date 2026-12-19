import { clearLoadedFonts } from '../fonts/loadedFonts';
import { forgetSections } from './remembered';

/** Clears data kept outside the remembered sections, such as in IndexedDB. Add to this list. */
const otherStores: (() => Promise<void>)[] = [clearLoadedFonts];

/** Removes everything stored on this device. Rejects if any of it couldn't be removed. */
export async function clearMyData() {
  const forget = async () => forgetSections();
  const results = await Promise.allSettled([forget(), ...otherStores.map((clear) => clear())]);
  // Again, in case another tab was just saving something that used one of the other stores.
  results.push(...(await Promise.allSettled([forget()])));
  if (results.some(({ status }) => status === 'rejected')) {
    throw new Error('Some data couldn’t be removed.');
  }
}
