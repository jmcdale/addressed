import { useEffect, useRef } from 'react';
import { Button } from '../app/Button';
import { addressLines } from '../core/recipient';
import type { ColumnUse } from './detectColumns';
import type { Column, Corrections, ImportResult, ListKind } from './importList';
import styles from './ImportDialog.module.css';

interface ReviewStepProps {
  result: ImportResult;
  corrections: Corrections;
  onCorrect: (corrections: Corrections) => void;
  onBack: () => void;
  onCancel: () => void;
  onAccept: () => void;
}

const useLabels: Record<ColumnUse, string> = {
  name: 'Name',
  address: 'Address',
  address2: 'Address line 2',
  city: 'City',
  state: 'State',
  zip: 'Zip',
  lines: 'Ready-made lines',
  ignore: 'Don’t use',
};

const delimiterNames: Record<string, string> = {
  '\t': 'tabs',
  ',': 'commas',
  ';': 'semicolons',
  '|': 'vertical bars',
};

const exampleCount = 3;

/** Shows what was found, and lets the user correct it. */
export function ReviewStep(props: ReviewStepProps) {
  const { result, corrections, onCorrect, onBack, onCancel, onAccept } = props;
  const { kind, delimiter, recipients, columns, rows, headerRow, warnings } = result;
  const count = recipients.length === 1 ? '1 recipient' : `${recipients.length} recipients`;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const source =
    kind === 'blocks'
      ? 'in address blocks'
      : columns.length > 1
        ? `in columns separated by ${delimiterNames[delimiter]}`
        : 'in a single column';

  return (
    <>
      <header className={styles.header}>
        <h2 id="import-heading" ref={heading} tabIndex={-1}>
          Check your addresses
        </h2>
        {/* Announces the result again whenever a correction changes it. */}
        <div role="status">
          {recipients.length > 0 && (
            <p>
              Found {count} {source}.
            </p>
          )}
          {warnings.map((warning) => (
            <p key={warning} className={recipients.length > 0 ? styles.warning : styles.problem}>
              {warning}
            </p>
          ))}
        </div>
      </header>
      <div className={`${styles.body} ${kind === 'columns' ? styles.review : ''}`}>
        <section className={styles.corrections} aria-label="What was found">
          <div className={styles.settings}>
            <label>
              Read the text as
              <select
                value={kind}
                onChange={(event) => onCorrect({ kind: event.target.value as ListKind })}
              >
                <option value="columns">Columns</option>
                <option value="blocks">Address blocks</option>
              </select>
            </label>
            {kind === 'columns' && (
              <label>
                Header row
                <select
                  value={headerRow ?? 'none'}
                  onChange={({ target: { value } }) =>
                    onCorrect({
                      ...corrections,
                      headerRow: value === 'none' ? null : Number(value),
                    })
                  }
                >
                  <option value="none">None, every row is a recipient</option>
                  {rows.map((cells, index) => (
                    <option key={index} value={index}>
                      {cells.filter(Boolean).join(', ').slice(0, 60)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {kind === 'columns' && (
            <>
              <h3 id="import-columns">What each column holds</h3>
              <ul className={styles.columns} aria-labelledby="import-columns">
                {columns.map((column) => (
                  <ColumnRow
                    key={column.index}
                    column={column}
                    onChange={(use) =>
                      onCorrect({
                        ...corrections,
                        uses: { ...corrections.uses, [column.index]: use },
                      })
                    }
                  />
                ))}
              </ul>
            </>
          )}
        </section>
        {recipients.length > 0 && (
          <section className={styles.examples} aria-labelledby="import-examples">
            <h3 id="import-examples">How they’ll print</h3>
            <ul>
              {recipients.slice(0, exampleCount).map((recipient, index) => (
                <li key={index}>
                  {addressLines(recipient).map((line, number) => (
                    <span key={number}>{line}</span>
                  ))}
                </li>
              ))}
            </ul>
            {recipients.length > exampleCount && (
              <p>and {recipients.length - exampleCount} more</p>
            )}
          </section>
        )}
      </div>
      <footer className={styles.actions}>
        <Button className={styles.back} onClick={onBack}>
          Back
        </Button>
        <Button className={styles.cancelReview} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="primary"
          aria-disabled={recipients.length === 0}
          onClick={() => recipients.length > 0 && onAccept()}
        >
          {recipients.length > 0 ? `Import ${count}` : 'Import'}
        </Button>
      </footer>
    </>
  );
}

function ColumnRow({ column, onChange }: { column: Column; onChange: (use: ColumnUse) => void }) {
  const { index, header, samples, use } = column;
  const id = `import-column-${index}`;
  return (
    <li data-ignored={use === 'ignore'}>
      <label htmlFor={id}>
        <span className={styles.columnName}>{header || `Column ${index + 1}`}</span>
        <span className={styles.samples}>{samples.join(' · ') || 'Empty'}</span>
      </label>
      <select id={id} value={use} onChange={(event) => onChange(event.target.value as ColumnUse)}>
        {Object.entries(useLabels).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </li>
  );
}
