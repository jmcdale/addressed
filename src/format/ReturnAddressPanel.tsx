import styles from './FormatPanel.module.css';

interface ReturnAddressPanelProps {
  returnAddress: string;
  onChange: (returnAddress: string) => void;
}

export function ReturnAddressPanel({ returnAddress, onChange }: ReturnAddressPanelProps) {
  return (
    <section className={styles.panel} aria-labelledby="return-address-heading">
      <h2 id="return-address-heading">Return address</h2>
      <div className={styles.field}>
        <label htmlFor="return-address">Your name and address</label>
        <textarea
          id="return-address"
          rows={3}
          value={returnAddress}
          aria-describedby="return-address-hint"
          onChange={(event) => onChange(event.target.value)}
        />
        <p id="return-address-hint" className={styles.hint}>
          Optional. Printed small at the top left.
        </p>
      </div>
    </section>
  );
}
