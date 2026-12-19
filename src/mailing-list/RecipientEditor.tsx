import { useEffect, useId, useRef, type ChangeEvent } from 'react';
import { Button } from '../app/Button';
import type { Recipient, SeparateFields } from '../core/recipient';
import { cleanText } from '../import/cleanText';
import styles from './RecipientEditor.module.css';

interface RecipientEditorProps {
  recipient: Recipient;
  /** Called with every key press, so that the preview follows along. */
  onChange: (recipient: Recipient) => void;
  onClose: () => void;
}

const fields: { field: keyof Omit<SeparateFields, 'lines'>; label: string }[] = [
  { field: 'name', label: 'Name' },
  { field: 'address', label: 'Address' },
  { field: 'address2', label: 'Address line 2' },
  { field: 'city', label: 'City' },
  { field: 'state', label: 'State' },
  { field: 'zip', label: 'Zip' },
];

export function RecipientEditor({ recipient, onChange, onClose }: RecipientEditorProps) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const original = useRef(recipient);

  useEffect(() => {
    form.current?.querySelector<HTMLElement>('input, textarea')?.focus();
  }, []);

  function cancel() {
    // Only the address goes back. Skipping isn't part of this form.
    onChange({ ...original.current, skipped: recipient.skipped });
    onClose();
  }

  return (
    <form
      ref={form}
      className={styles.form}
      aria-label="Edit recipient"
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        // While composing a character, Escape belongs to the keyboard.
        if (event.key === 'Escape' && !event.nativeEvent.isComposing) cancel();
      }}
    >
      {recipient.lines ? (
        <div className={styles.field}>
          <label htmlFor={`${id}-lines`}>Address, as printed</label>
          <textarea
            id={`${id}-lines`}
            rows={Math.max(4, recipient.lines.length + 1)}
            value={recipient.lines.join('\n')}
            onChange={(event) => onChange({ ...recipient, lines: readTyped(event).split('\n') })}
          />
        </div>
      ) : (
        fields.map(({ field, label }) => (
          <div key={field} className={`${styles.field} ${styles[field] ?? ''}`}>
            <label htmlFor={`${id}-${field}`}>{label}</label>
            <input
              id={`${id}-${field}`}
              value={recipient[field]}
              onChange={(event) => onChange({ ...recipient, [field]: readTyped(event) })}
            />
          </div>
        ))
      )}
      <div className={styles.actions}>
        <Button type="submit">Done</Button>
        <Button variant="link" onClick={cancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/**
 * Cleans text the way importing does, so that an exported list prints the same when it comes back.
 * Pasted text can hold characters that nobody can see and fonts can't print.
 */
function readTyped(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): string {
  const { value } = event.target;
  const composing = (event.nativeEvent as InputEvent).isComposing;
  return composing ? value : cleanText(value).replace(/[ \t]+/g, ' ');
}
