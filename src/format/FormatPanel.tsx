import {
  customLimits,
  CUSTOM_ENVELOPE_ID,
  describeSize,
  labelSheets,
  readInches,
  standardEnvelopes,
} from '../core/formats';
import { LabelContentField } from './LabelContentField';
import type { FormatChoice } from './rememberedFormat';
import type { LabelSheetChoice } from './rememberedLabelSheet';
import styles from './FormatPanel.module.css';

interface FormatPanelProps {
  choice: FormatChoice;
  onChange: (choice: FormatChoice) => void;
  labelSheet: LabelSheetChoice;
  onLabelSheetChange: (labelSheet: LabelSheetChoice) => void;
}

export function FormatPanel(props: FormatPanelProps) {
  const { choice, onChange, labelSheet, onLabelSheetChange } = props;
  return (
    <section className={styles.panel} aria-labelledby="format-heading">
      <h2 id="format-heading">Format</h2>
      <div className={styles.field}>
        <label htmlFor="format">Printing on</label>
        <select
          id="format"
          value={choice.formatId}
          onChange={(event) => onChange({ ...choice, formatId: event.target.value })}
        >
          <optgroup label="Envelopes">
            {standardEnvelopes.map((format) => (
              <option key={format.id} value={format.id}>
                {format.name}, {describeSize(format)}
              </option>
            ))}
            <option value={CUSTOM_ENVELOPE_ID}>Custom size</option>
          </optgroup>
          <optgroup label="Label sheets">
            {labelSheets.map((format) => (
              <option key={format.id} value={format.id}>
                {format.name} labels
              </option>
            ))}
          </optgroup>
        </select>
      </div>
      {choice.formatId === CUSTOM_ENVELOPE_ID && (
        <div className={styles.dimensions}>
          <InchesField
            label="Width"
            limits={customLimits.width}
            value={choice.customWidth}
            onChange={(customWidth) => onChange({ ...choice, customWidth })}
          />
          <InchesField
            label="Height"
            limits={customLimits.height}
            value={choice.customHeight}
            onChange={(customHeight) => onChange({ ...choice, customHeight })}
          />
        </div>
      )}
      {labelSheets.some(({ id }) => id === choice.formatId) && (
        <LabelContentField
          content={labelSheet.content}
          onChange={(content) => onLabelSheetChange({ ...labelSheet, content })}
        />
      )}
    </section>
  );
}

interface InchesFieldProps {
  label: 'Width' | 'Height';
  limits: { min: number; max: number };
  value: string;
  onChange: (value: string) => void;
}

function InchesField({ label, limits, value, onChange }: InchesFieldProps) {
  const id = `custom-${label.toLowerCase()}`;
  const invalid = readInches(value, limits) === undefined;
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label} in inches</label>
      <input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        value={value}
        aria-invalid={invalid}
        aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(event.target.value)}
      />
      {/* Always one short line, so that a mistake changes the words without moving anything. */}
      <p id={`${id}-hint`} aria-live="polite" className={invalid ? styles.error : styles.hint}>
        {invalid ? 'Must be' : 'From'} {limits.min} to {limits.max}
      </p>
    </div>
  );
}
