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
      {/* The flap on the back, showing faintly through the paper. */}
      <svg className={styles.back} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path className={styles.flap} d="M0 0 L45 36 Q50 40 55 36 L100 0 Z" />
      </svg>
      <div className={styles.content}>{children}</div>
    </div>
  );
}
