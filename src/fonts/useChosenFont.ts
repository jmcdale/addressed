import { bundledFonts, type BundledFont } from './bundledFonts';
import { useLoadedFonts, type LoadedFont } from './loadedFonts';

interface ChosenFont {
  /** Missing only for the moment until it is known which fonts are on this device. */
  chosen: BundledFont | LoadedFont | undefined;
  /** Whether `chosen` is the default because the font asked for isn't on this device. */
  missing: boolean;
}

/** Finds a font by its id, or else the default. */
export function useChosenFont(id: string, defaultId: string): ChosenFont {
  const loaded = useLoadedFonts();
  const find = (wanted: string) =>
    [...bundledFonts, ...loaded.fonts].find((font) => font.id === wanted);
  const chosen = find(id);
  if (chosen || !loaded.ready) return { chosen, missing: false };
  return { chosen: find(defaultId), missing: true };
}
