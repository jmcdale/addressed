import type { ReactNode } from 'react';
import { useModal } from '../app/useModal';
import styles from './ImportDialog.module.css';

interface ImportDialogProps {
  /** A file is being held over the page. */
  dragging: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function ImportDialog({ dragging, onClose, children }: ImportDialogProps) {
  const dialog = useModal();
  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      data-dragging={dragging}
      aria-labelledby="import-heading"
      onCancel={(event) => {
        // Leaving the file chooser without a file sends this event too.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
    >
      {children}
    </dialog>
  );
}
