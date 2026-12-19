import type { ReactNode } from 'react';
import styles from './PreviewPanel.module.css';

/** Stands in for the preview while there is nothing that can be printed. Its children say why. */
export function NoPreview({ children }: { children: ReactNode }) {
  return (
    <section className={styles.panel} aria-label="Preview">
      <div className={styles.empty}>{children}</div>
    </section>
  );
}
