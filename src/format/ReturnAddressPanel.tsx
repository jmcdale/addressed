import type { ReactNode, Ref } from 'react';
import styles from './FormatPanel.module.css';

interface ReturnAddressPanelProps {
  /** The text field, so that it can be focused. */
  ref?: Ref<HTMLTextAreaElement>;
  returnAddress: string;
  /** Says where it's printed, and whether it's needed. */
  hint: string;
  onChange: (returnAddress: string) => void;
  /** What is wrong with it, if anything. */
  children?: ReactNode;
}

export function ReturnAddressPanel(props: ReturnAddressPanelProps) {
  const { ref, returnAddress, hint, onChange, children } = props;
  return (
    <section className={styles.panel} aria-labelledby="return-address-heading">
      <h2 id="return-address-heading">Return address</h2>
      <div className={styles.field}>
        <label htmlFor="return-address">Your name and address</label>
        <textarea
          ref={ref}
          id="return-address"
          rows={3}
          value={returnAddress}
          aria-describedby="return-address-hint return-address-warnings"
          onChange={(event) => onChange(event.target.value)}
        />
        <p id="return-address-hint" className={styles.hint}>
          {hint}
        </p>
        <div id="return-address-warnings" aria-live="polite">
          {children}
        </div>
      </div>
    </section>
  );
}
