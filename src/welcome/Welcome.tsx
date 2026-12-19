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
        <Stamp />
      </div>
    </div>
  );
}

/** A sprig in an oval, with a row of holes along each edge. */
function Stamp() {
  const holes = [4, 12, 20, 28, 36, 44, 52];
  const more = [...holes, 60, 68];
  return (
    <svg className={styles.stamp} viewBox="0 0 56 72">
      <mask id="stamp-holes">
        {/* White shows and black hides. These aren't colors of the design. */}
        <rect width="56" height="72" fill="#fff" />
        {holes.flatMap((x) => [0, 72].map((y) => <circle key={`${x} ${y}`} cx={x} cy={y} r="2.5" />))}
        {more.flatMap((y) => [0, 56].map((x) => <circle key={`${x} ${y}`} cx={x} cy={y} r="2.5" />))}
      </mask>
      <g mask="url(#stamp-holes)">
        <rect className={styles.stampPaper} width="56" height="72" />
        <rect className={styles.stampInk} x="6" y="6" width="44" height="60" />
        <ellipse className={styles.stampPaper} cx="28" cy="36" rx="17" ry="24" />
        <path className={styles.sprig} d="M28 55 C28 44 27 32 29 19" />
        {[0, 1, 2, 3].map((pair) => (
          <path
            key={pair}
            className={styles.stampInk}
            d="M28 0 C23 0 18 -4 17 -10 C23 -10 28 -6 28 0 C28 -6 33 -10 39 -10 C38 -4 33 0 28 0Z"
            transform={`translate(${28 * (0.12 + pair * 0.08) + pair * 0.2} ${48 - pair * 7.5}) scale(${0.88 - pair * 0.08})`}
          />
        ))}
      </g>
    </svg>
  );
}
