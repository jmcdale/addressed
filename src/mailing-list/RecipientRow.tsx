import { memo, useLayoutEffect, useRef } from 'react';
import { Button } from '../app/Button';
import { addressLines, recipientName, type Recipient } from '../core/recipient';
import { RecipientEditor } from './RecipientEditor';
import styles from './RecipientRow.module.css';

/** The same object between renders, so that only the rows that change are drawn again. */
export interface RowActions {
  select: (id: string) => void;
  change: (recipient: Recipient) => void;
  /** Opens the row for editing, or closes it. */
  edit: (id: string, editing: boolean) => void;
  /** Without an id, goes back to everyone. */
  startFrom: (id: string | undefined) => void;
}

interface RecipientRowProps {
  recipient: Recipient;
  selected: boolean;
  editing: boolean;
  isStart: boolean;
  /** Above the start point, so left out. */
  above: boolean;
  /** Has a warning. The preview says what it is. */
  warned: boolean;
  actions: RowActions;
}

/** Identifies the part of a row that takes focus when the row is revealed. */
export const rowButtonId = (recipientId: string) => `recipient-${recipientId}`;

export const RecipientRow = memo(function RecipientRow(props: RecipientRowProps) {
  const { recipient, selected, editing, isStart, above, warned, actions } = props;
  const { id, skipped = false } = recipient;
  const name = recipientName(recipient);
  const editButton = useRef<HTMLButtonElement>(null);

  // The form that had focus has gone, so return focus to the button that opened it.
  const wasEditing = useRef(editing);
  useLayoutEffect(() => {
    if (wasEditing.current && !editing && document.activeElement === document.body) {
      editButton.current?.focus();
    }
    wasEditing.current = editing;
  }, [editing]);

  return (
    <li className={styles.item} data-left-out={above || skipped || undefined}>
      {isStart && <p className={styles.start}>Printing starts here</p>}
      <div
        className={styles.row}
        data-selected={selected || undefined}
        data-compact={(!selected && !isStart && !editing) || undefined}
      >
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={!skipped}
            aria-label={`Print ${name}`}
            title={skipped ? 'Skipped. Tick to print.' : 'Untick to skip.'}
            onChange={(event) => actions.change({ ...recipient, skipped: !event.target.checked })}
          />
        </label>
        <button
          type="button"
          id={rowButtonId(id)}
          className={styles.select}
          aria-current={selected}
          onClick={() => actions.select(id)}
        >
          <span className={styles.name}>{name}</span>
          {warned && (
            <span className={styles.warned} title="Has a warning">
              <span className={styles.hidden}> (has a warning) </span>
            </span>
          )}
          <span className={styles.address}>{addressLines(recipient).slice(1).join(', ')}</span>
          {(above || skipped) && (
            <span className={styles.hidden}>{skipped ? ' (skipped)' : ' (above the start)'}</span>
          )}
        </button>
        {editing ? (
          <div className={styles.editor}>
            <RecipientEditor
              recipient={recipient}
              onChange={actions.change}
              onClose={() => actions.edit(id, false)}
            />
          </div>
        ) : (
          <div className={styles.actions}>
            <Button
              ref={editButton}
              variant="link"
              className={styles.edit}
              aria-label={`Edit ${name}`}
              onClick={() => actions.edit(id, true)}
            >
              Edit
            </Button>
            <Button
              variant="link"
              className={styles.startFrom}
              aria-label={isStart ? undefined : `Start from here: ${name}`}
              title={isStart ? undefined : 'Start from here'}
              onClick={() => actions.startFrom(isStart ? undefined : id)}
            >
              {!isStart && (
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M2 2.75h12M8 6v7.25M4.75 10 8 13.25 11.25 10" />
                </svg>
              )}
              <span>{isStart ? 'Go back to everyone' : 'Start from here'}</span>
            </Button>
          </div>
        )}
      </div>
    </li>
  );
});
