import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from './Button';
import styles from './ConfirmDialog.module.css';

interface ConfirmDialogProps {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  /** Shown if onConfirm fails. The dialog then stays open. */
  failureMessage?: string;
  onConfirm: () => void | Promise<void>;
  /** Called when the dialog has closed, confirmed or not. Stop rendering it then. */
  onClose: () => void;
}

/** Asks before doing something that can't be undone. It's open for as long as it's rendered. */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const { title, children, confirmLabel, failureMessage, onConfirm, onClose } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<'asking' | 'working' | 'failed'>('asking');
  const id = useId();

  // Before anything else can happen, so that a quick key press can't reach the page behind.
  useLayoutEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  // Tells the parent straight away. The browser's close event comes a moment later, and until then
  // the parent would ignore a request to open the dialog again.
  function close() {
    // Closing, rather than just disappearing, returns focus to where it was.
    dialog.current?.close();
    onClose();
  }

  async function confirm() {
    if (status === 'working') return;
    setStatus('working');
    try {
      await onConfirm();
      close();
    } catch {
      setStatus('failed');
    }
  }

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClose={onClose}
    >
      <h2 id={`${id}-title`}>{title}</h2>
      <div id={`${id}-text`} className={styles.text}>
        {children}
      </div>
      {status === 'failed' && (
        <p role="alert" className={styles.failure}>
          {failureMessage ?? 'That didn’t work. Try again.'}
        </p>
      )}
      <div className={styles.actions}>
        {/* First, so that it gets focus when the dialog opens. */}
        <Button onClick={close}>Cancel</Button>
        <Button variant="danger" aria-disabled={status === 'working'} onClick={confirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
