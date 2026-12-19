import type { CSSProperties, ReactNode } from 'react';
import styles from './Envelope.module.css';

interface EnvelopeProps {
  /** Only the proportions matter, so any unit will do. */
  width: number;
  height: number;
  children?: ReactNode;
}

/** A realistic envelope front. Purely decorative: only its children are printed. */
export function Envelope({ width, height, children }: EnvelopeProps) {
  return (
    <div className={styles.envelope} style={{ '--ratio': width / height } as CSSProperties}>
      {children}
    </div>
  );
}
