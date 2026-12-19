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
  // Deep enough to look like a real flap, without becoming a spike on a tall envelope.
  const flap = Math.min(height * 0.4, width * 0.38);
  return (
    <div className={styles.envelope} style={{ '--ratio': width / height } as CSSProperties}>
      {/* The flap on the back, showing faintly through the paper. */}
      <svg className={styles.back} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        <path
          className={styles.flap}
          d={`M0 0 L${width * 0.45} ${flap * 0.9} Q${width / 2} ${flap} ${width * 0.55} ${flap * 0.9} L${width} 0 Z`}
        />
      </svg>
      <div className={styles.content}>{children}</div>
    </div>
  );
}
