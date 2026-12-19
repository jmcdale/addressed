import { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ConfirmDialog } from '../app/ConfirmDialog';
import type { Address } from '../core/recipient';
import { ImportDialog } from './ImportDialog';
import { importList, type Corrections } from './importList';
import { readFile, UnreadableFile } from './readFile';
import { ReviewStep } from './ReviewStep';
import { TextStep } from './TextStep';
import { useFileDrop } from './useFileDrop';
import styles from './ImportDialog.module.css';

interface ImportAddressesProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** How many recipients an import would replace. */
  currentCount: number;
  onImport: (addresses: Address[]) => void;
}

/** Takes the user from pasted text or a file to a new mailing list. */
export function ImportAddresses(props: ImportAddressesProps) {
  const { open, onOpenChange, currentCount, onImport } = props;
  const [text, setText] = useState('');
  const [corrections, setCorrections] = useState<Corrections>({});
  const [reviewing, setReviewing] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [asking, setAsking] = useState(false);
  const confirmed = useRef(false);
  const latestFile = useRef<File>(undefined);

  const result = useMemo(
    () => (reviewing ? importList(text, corrections) : undefined),
    [reviewing, text, corrections],
  );

  function changeText(next: string) {
    latestFile.current = undefined;
    setText(next);
    setCorrections({});
    setProblem(undefined);
  }

  function review(next: string) {
    changeText(next);
    const { recipients, columns, warnings } = importList(next);
    // Choosing what each column holds could still help, but only if there are columns.
    const canReview = recipients.length > 0 || columns.length > 1;
    setReviewing(canReview);
    if (!canReview) setProblem(warnings[0]);
  }

  async function openFiles(files: File[]) {
    const [file] = files;
    if (!file) return;
    onOpenChange(true);
    setAsking(false);
    latestFile.current = file;
    let contents = '';
    let failure: string | undefined;
    if (files.length > 1) {
      failure = 'Choose one file at a time. A mailing list comes from a single file.';
    } else {
      try {
        contents = await readFile(file);
      } catch (error) {
        if (!(error instanceof UnreadableFile)) throw error;
        failure = error.message;
      }
    }
    // Something else may have been pasted or chosen meanwhile.
    if (latestFile.current !== file) return;
    if (failure === undefined) {
      review(contents);
    } else {
      setReviewing(false);
      setProblem(failure);
    }
  }
  const dragging = useFileDrop(openFiles);

  function close() {
    latestFile.current = undefined;
    setReviewing(false);
    setProblem(undefined);
    onOpenChange(false);
  }

  function finish() {
    if (!result) return;
    // The page can't take focus until the dialog has really gone.
    flushSync(close);
    changeText('');
    onImport(result.recipients);
  }

  if (!open) return dragging && <p className={styles.dropHere}>Drop your file to import it</p>;

  return (
    <>
      <ImportDialog dragging={dragging} onClose={close}>
        {result ? (
          <ReviewStep
            result={result}
            corrections={corrections}
            onCorrect={setCorrections}
            onBack={() => setReviewing(false)}
            onCancel={close}
            onAccept={() => (currentCount > 0 ? setAsking(true) : finish())}
          />
        ) : (
          <TextStep
            text={text}
            problem={problem}
            onChange={changeText}
            onContinue={review}
            onFiles={openFiles}
            onCancel={close}
          />
        )}
      </ImportDialog>
      {asking && result && (
        <ConfirmDialog
          title="Replace your mailing list?"
          confirmLabel="Replace list"
          onConfirm={() => {
            confirmed.current = true;
          }}
          onClose={() => {
            setAsking(false);
            // Only once this dialog is out of the way, so that focus can return to the page.
            if (confirmed.current) finish();
            confirmed.current = false;
          }}
        >
          <p>
            {currentCount === 1 ? 'The recipient' : `The ${currentCount} recipients`} on your list
            now, and any changes you’ve made to them here, will be replaced by{' '}
            {countRecipients(result.recipients.length)}.
          </p>
          <p>All your other settings stay as they are.</p>
        </ConfirmDialog>
      )}
    </>
  );
}

function countRecipients(count: number): string {
  return count === 1 ? 'this 1 recipient' : `these ${count} recipients`;
}
