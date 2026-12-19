import { useEffect, useRef } from 'react';
import { Button } from '../app/Button';
import styles from './ImportDialog.module.css';

interface TextStepProps {
  text: string;
  problem: string | undefined;
  onChange: (text: string) => void;
  onContinue: (text: string) => void;
  onFiles: (files: File[]) => void;
  onCancel: () => void;
}

const placeholder = `The Example Family
12 Sample Street
Testville, OR 00123

Zoë Fictícia
2201 Make-Believe Boulevard
Inventia, CA 00234`;

/** Where the user brings their addresses. */
export function TextStep(props: TextStepProps) {
  const { text, problem, onChange, onContinue, onFiles, onCancel } = props;
  const textArea = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const pasted = useRef<string>(undefined);

  // Ready to paste, over anything that's still here from before.
  useEffect(() => textArea.current?.select(), []);

  function change(next: string) {
    const isWholePaste = pasted.current !== undefined && sameText(pasted.current, next);
    pasted.current = undefined;
    if (isWholePaste) onContinue(next);
    else onChange(next);
  }

  return (
    <>
      <header className={styles.header}>
        <h2 id="import-heading">Import addresses</h2>
        <p id="import-hint">
          Copy the cells from your spreadsheet and paste them here. You can also paste addresses
          with a blank line between them.
        </p>
      </header>
      <div className={styles.body}>
        <textarea
          ref={textArea}
          className={styles.text}
          aria-label="Addresses"
          aria-describedby={problem ? 'import-problem import-hint' : 'import-hint'}
          aria-invalid={problem !== undefined}
          placeholder={placeholder}
          spellCheck={false}
          value={text}
          onPaste={(event) => {
            pasted.current = event.clipboardData.getData('text');
          }}
          onChange={(event) => change(event.target.value)}
        />
        {problem && (
          <p id="import-problem" role="alert" className={styles.problem}>
            {problem}
          </p>
        )}
        <div className={styles.file}>
          <Button onClick={() => fileInput.current?.click()}>Choose a file</Button>
          <p>or drop one anywhere on this page. CSV, TSV and text files work.</p>
          <input
            ref={fileInput}
            type="file"
            hidden
            accept=".csv,.tsv,.tab,.txt,text/csv,text/tab-separated-values,text/plain"
            onChange={(event) => {
              const files = [...(event.target.files ?? [])];
              // So that choosing the same file again, after fixing it, still counts as a change.
              event.target.value = '';
              onFiles(files);
            }}
          />
        </div>
      </div>
      <footer className={styles.actions}>
        <p className={styles.privacy}>Your addresses never leave your device.</p>
        <Button onClick={onCancel}>Cancel</Button>
        <Button
          variant="primary"
          aria-disabled={!text.trim()}
          onClick={() => text.trim() && onContinue(text)}
        >
          Continue
        </Button>
      </footer>
    </>
  );
}

/** Browsers may change the line breaks in what is pasted. */
function sameText(a: string, b: string): boolean {
  const withoutBreaks = (text: string) => text.replace(/[\r\n]/g, '');
  return withoutBreaks(a) === withoutBreaks(b);
}
