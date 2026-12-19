import type { LabelSheetContent } from '../core/layout';
import styles from './FormatPanel.module.css';

const contents: { value: LabelSheetContent; name: string }[] = [
  { value: 'recipients', name: 'Recipients, one label each' },
  { value: 'returnAddress', name: 'My return address on every label' },
];

interface LabelContentFieldProps {
  content: LabelSheetContent;
  onChange: (content: LabelSheetContent) => void;
}

export function LabelContentField({ content, onChange }: LabelContentFieldProps) {
  return (
    <fieldset className={styles.choices}>
      <legend>Print on the labels</legend>
      {contents.map(({ value, name }) => (
        <label key={value}>
          <input
            type="radio"
            name="label-content"
            checked={content === value}
            onChange={() => onChange(value)}
          />
          {name}
        </label>
      ))}
    </fieldset>
  );
}
