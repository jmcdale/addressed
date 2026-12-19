import { useId, type CSSProperties } from 'react';
import { Button } from '../app/Button';
import { MIN_SIZE, type Style } from '../core/style';
import { bundledFonts } from '../fonts/bundledFonts';
import { defaultStyles, MAX_SIZE, type StyleKind } from './rememberedStyle';
import styles from './StylePanel.module.css';

const inks = [
  { name: 'Black', color: '#000000' },
  { name: 'Blue', color: '#1f3b6d' },
  { name: 'Green', color: '#24523b' },
  { name: 'Burgundy', color: '#7a1f2e' },
  { name: 'Brown', color: '#5b3a1e' },
];

const fontKinds = ['Sans serif', 'Serif', 'Script'] as const;

interface StylePanelProps {
  kind: StyleKind;
  style: Style;
  onChange: (style: Style) => void;
}

export function StylePanel({ kind, style, onChange }: StylePanelProps) {
  const id = useId();
  const change = (changes: Partial<Style>) => onChange({ ...style, ...changes });
  const isCustomInk = !inks.some(({ color }) => color === style.color);

  return (
    <section className={styles.panel} aria-labelledby={`${id}-heading`}>
      <header className={styles.header}>
        <h2 id={`${id}-heading`}>Style</h2>
        <Button variant="link" aria-label="Reset style" onClick={() => onChange(defaultStyles[kind])}>
          Reset
        </Button>
      </header>

      <div className={styles.field}>
        <label htmlFor={`${id}-font`}>Font</label>
        <select
          id={`${id}-font`}
          className={styles.select}
          value={style.font}
          onChange={(event) => change({ font: event.target.value })}
        >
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
      </div>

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
          max={MAX_SIZE}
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
          <label className={styles.custom} data-selected={isCustomInk}>
            <input
              type="color"
              aria-label={isCustomInk ? 'Custom ink color, in use' : 'Custom ink color'}
              value={style.color}
              onChange={(event) => change({ color: event.target.value })}
            />
            Custom
          </label>
        </div>
      </fieldset>
    </section>
  );
}
