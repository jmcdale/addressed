import type { LayoutWarning } from '../core/layout';
import { describeFix, describeProblem } from './describeWarning';
import styles from './warnings.module.css';

/** What is wrong with the return address, to show beside its field. */
export function ReturnAddressWarnings({ warnings }: { warnings: LayoutWarning[] }) {
  return warnings
    .filter(({ recipientId }) => recipientId === undefined)
    .map((warning) => (
      <p key={warning.type} className={styles.besideField}>
        {describeProblem(warning)}. {describeFix(warning)}
      </p>
    ));
}
