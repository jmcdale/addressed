import { useId, useRef, useState } from 'react';
import { Button } from '../app/Button';
import { bundledFonts } from './bundledFonts';
import { maxMegabytes, UnusableFont } from './checkFontFile';
import { loadFont, removeFont, useLoadedFonts } from './loadedFonts';
import styles from './FontField.module.css';

const fontKinds = ['Sans serif', 'Serif', 'Script'] as const;

interface FontFieldProps {
  /** The id of the font in use. */
  fontId: string | undefined;
  defaultFontId: string;
  onChange: (fontId: string) => void;
}

/** Chooses a bundled font, or one the user loads from a file. */
export function FontField({ fontId, defaultFontId, onChange }: FontFieldProps) {
  const id = useId();
  const { fonts: loadedFonts } = useLoadedFonts();
  const inUse = loadedFonts.find((font) => font.id === fontId);
  const select = useRef<HTMLSelectElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string>();
  const [news, setNews] = useState<string>();

  function choose(next: string) {
    setError(undefined);
    setNews(undefined);
    onChange(next);
  }

  async function load(file: File) {
    setError(undefined);
    setNews(undefined);
    setChecking(true);
    try {
      const font = await loadFont(file);
      onChange(font.id);
      setNews(`Now using ${font.name}.`);
    } catch (problem) {
      setError(
        problem instanceof UnusableFont
          ? problem.message
          : `“${file.name}” couldn’t be loaded. Try again, or choose another font.`,
      );
    } finally {
      setChecking(false);
    }
  }

  async function remove() {
    if (!inUse) return;
    choose(defaultFontId);
    // The button that was pressed is about to disappear.
    select.current?.focus();
    const fallback = bundledFonts.find((font) => font.id === defaultFontId)?.name;
    try {
      await removeFont(inUse);
      setNews(`${inUse.name} was removed. Now using ${fallback}.`);
    } catch {
      setError(`${inUse.name} couldn’t be removed from this device. Try again.`);
    }
  }

  return (
    <div className={styles.field}>
      <label htmlFor={`${id}-font`}>Font</label>
      <select
        ref={select}
        id={`${id}-font`}
        className={styles.select}
        value={fontId ?? ''}
        onChange={(event) => choose(event.target.value)}
      >
        {/* Only until it is known which fonts are on this device. */}
        {fontId === undefined && <option value="">Loading…</option>}
        {loadedFonts.length > 0 && (
          <optgroup label="Your fonts">
            {loadedFonts.map((font) => (
              <option key={font.id} value={font.id}>
                {font.name}
              </option>
            ))}
          </optgroup>
        )}
        {fontKinds.map((fontKind) => (
          <optgroup key={fontKind} label={fontKind}>
            {bundledFonts
              .filter((font) => font.kind === fontKind)
              .map((font) => (
                <option key={font.id} value={font.id}>
                  {font.name}
                </option>
              ))}
          </optgroup>
        ))}
      </select>

      <div className={styles.actions}>
        <Button
          variant="link"
          aria-disabled={checking}
          aria-describedby={`${id}-hint`}
          onClick={() => !checking && fileInput.current?.click()}
        >
          {checking ? 'Checking the font…' : 'Load your own font'}
        </Button>
        {inUse && (
          <Button variant="link" aria-label={`Remove ${inUse.name}`} onClick={remove}>
            Remove this font
          </Button>
        )}
      </div>
      <input
        ref={fileInput}
        type="file"
        accept=".ttf,.otf,font/ttf,font/otf"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          // So that choosing the same file again still counts as a change.
          event.target.value = '';
          if (file) void load(file);
        }}
      />
      <p id={`${id}-hint`} className={styles.hint}>
        A .ttf or .otf file, up to {maxMegabytes} MB. It stays on this device.
      </p>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <p role="status" className={styles.news}>
        {news}
      </p>
      {inUse && !inUse.saved && (
        <p role="alert" className={styles.notSaved}>
          Your browser isn’t letting Addressed keep this font. You can use it until you close or
          reload this page.
        </p>
      )}
    </div>
  );
}
