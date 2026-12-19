import { useId, useState, type ReactNode } from 'react';
import { Button } from './Button';
import { useModal } from './useModal';
import styles from './ConfirmDialog.module.css';

interface ConfirmDialogProps {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  /** Shown if onConfirm fails, and needed if it can. The dialog then stays open. */
  failureMessage?: string;
  onConfirm: () => void | Promise<void>;
  /** Called when the dialog has closed, confirmed or not. Stop rendering it then. */
  onClose: () => void;
}

/** Asks before doing something that can't be undone. It's open for as long as it's rendered. */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const { title, children, confirmLabel, failureMessage, onConfirm, onClose } = props;
  const dialog = useModal();
  const [status, setStatus] = useState<'asking' | 'working' | 'failed'>('asking');
  const id = useId();

  // Tells the parent straight away. The browser's close event comes a moment later, and until then
  // the parent would ignore a request to open the dialog again.
  function close() {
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
      // Browsers can close it themselves. This comes late, so it may be open again by then.
      onClose={(event) => !event.currentTarget.open && onClose()}
    >
      <h2 id={`${id}-title`}>{title}</h2>
      <div id={`${id}-text`} className={styles.text}>
        {children}
      </div>
      {status === 'failed' && (
        <p role="alert" className={styles.failure}>
          {failureMessage}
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
