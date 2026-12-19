import { useId, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { Button } from '../app/Button';
import { defaultStyles, MIN_SIZE, type Style, type StyleKind } from '../core/style';
import { FontField } from '../fonts/FontField';
import { maxSizes } from './rememberedStyle';
import styles from './StylePanel.module.css';

const inks = [
  { name: 'Black', color: '#000000' },
  { name: 'Blue', color: '#1f3b6d' },
  { name: 'Green', color: '#24523b' },
  { name: 'Burgundy', color: '#7a1f2e' },
  { name: 'Brown', color: '#5b3a1e' },
];

interface StylePanelProps {
  kind: StyleKind;
  style: Style;
  /** The font in use, which is not the style's own while that is missing from this device. */
  fontId: string | undefined;
  onChange: (style: Style) => void;
}

export function StylePanel({ kind, style, fontId, onChange }: StylePanelProps) {
  const id = useId();
  const change = (changes: Partial<Style>) => onChange({ ...style, ...changes });
  // A font takes a moment to load, and the rest of the style may change in the meantime.
  const latest = useRef({ style, onChange });
  useLayoutEffect(() => {
    latest.current = { style, onChange };
  });
  const isCustomInk = !inks.some(({ color }) => color === style.color);

  return (
    <section className={styles.panel} aria-labelledby={`${id}-heading`}>
      <header className={styles.header}>
        <h2 id={`${id}-heading`}>Style</h2>
        <Button variant="link" aria-label="Reset style" onClick={() => onChange(defaultStyles[kind])}>
          Reset
        </Button>
      </header>

      <FontField
        fontId={fontId}
        defaultFontId={defaultStyles[kind].font}
        onChange={(font) => {
          const { style, onChange } = latest.current;
          onChange({ ...style, font });
        }}
      />

      <div className={styles.field}>
        <div className={styles.labelAndValue}>
          <label htmlFor={`${id}-size`}>Size</label>
          <span aria-hidden="true">{style.size} pt</span>
        </div>
        <input
          id={`${id}-size`}
          className={styles.slider}
          type="range"
          min={MIN_SIZE}
          max={maxSizes[kind]}
          step={1}
          value={style.size}
          aria-valuetext={`${style.size} points`}
          onChange={(event) => change({ size: Number(event.target.value) })}
        />
      </div>

      <fieldset className={styles.field}>
        <legend>Alignment</legend>
        <div className={styles.segments}>
          {(['left', 'center'] as const).map((align) => (
            <label key={align}>
              <input
                type="radio"
                name={`${id}-align`}
                checked={style.align === align}
                onChange={() => change({ align })}
              />
              <svg viewBox="0 0 16 12" aria-hidden="true">
                <path d={align === 'left' ? 'M1 1h14M1 6h8M1 11h11' : 'M1 1h14M4 6h8M2.5 11h11'} />
              </svg>
              {align === 'left' ? 'Left' : 'Center'}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles.field}>
        <legend>Ink color</legend>
        <div className={styles.inks}>
          {inks.map(({ name, color }) => (
            <input
              key={color}
              type="radio"
              name={`${id}-ink`}
              className={styles.ink}
              style={{ '--swatch': color } as CSSProperties}
              aria-label={name}
              title={name}
              checked={style.color === color}
              onChange={() => change({ color })}
            />
          ))}
          <input
            type="color"
            className={styles.customInk}
            data-selected={isCustomInk}
            aria-label={isCustomInk ? 'Custom ink color, in use' : 'Custom ink color'}
            title="Custom"
            value={style.color}
            onChange={(event) => change({ color: event.target.value })}
          />
        </div>
      </fieldset>
    </section>
  );
}
