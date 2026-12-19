import { Button } from '../app/Button';
import { a7 } from '../core/formats';
import { layout } from '../core/layout';
import type { Style } from '../core/style';
import type { AddressFont } from '../fonts/openFont';
import { sampleRecipients } from '../mailing-list/sampleRecipients';
import { Envelope } from '../preview/Envelope';
import { PagePreview } from '../preview/PagePreview';
import styles from './Welcome.module.css';

interface WelcomeProps {
  /** Missing while the font file loads. */
  font: AddressFont | undefined;
  style: Style;
  onImport: () => void;
  onTrySample: () => void;
}

export function Welcome({ font, style, onImport, onTrySample }: WelcomeProps) {
  const example =
    font && layout({ recipients: sampleRecipients.slice(0, 1), format: a7, style, font }).pages[0];

  return (
    <div className={styles.welcome}>
      <div className={styles.words}>
        <h2>Beautifully addressed envelopes, in minutes.</h2>
        <p className={styles.lead}>
          Bring your list from a spreadsheet, see exactly how every envelope will look, then
          download one PDF that’s ready to print.
        </p>
        <div className={styles.start}>
          <Button variant="primary" onClick={onImport}>
            Import your addresses
          </Button>
          <Button className={styles.sample} onClick={onTrySample}>
            Try it with sample addresses
          </Button>
        </div>
        <p className={styles.hint}>Paste from a spreadsheet, or use a CSV file.</p>
        <p className={styles.privacy}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M6 9V6.5a4 4 0 0 1 8 0V9M4.5 9h11v8h-11z" />
          </svg>
          Your addresses never leave your device.
        </p>
      </div>
      <div className={styles.picture} aria-hidden="true">
        <Envelope width={a7.widthInches} height={a7.heightInches}>
          {example && font && <PagePreview page={example} font={font} />}
        </Envelope>
      </div>
    </div>
  );
}
