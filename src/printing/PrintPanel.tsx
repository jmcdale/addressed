import { useRef, useState, type ReactNode } from 'react';
import { Button } from '../app/Button';
import { describePaper, type Format } from '../core/formats';
import type { LayoutResult } from '../core/layout';
import type { AddressFont } from '../fonts/openFont';
import { savePdf } from './savePdf';
import { WhoPrints, type WhoPrintsProps } from './WhoPrints';
import styles from './PrintPanel.module.css';

interface PrintPanelProps {
  /** Missing, like the format, while the chosen size can't be used. */
  layout: LayoutResult | undefined;
  font: AddressFont;
  format: Format | undefined;
  /** False while the chosen font loads, when the layout still uses the previous one. */
  ready: boolean;
  /** Why there is nothing to print, with what to do about it. */
  blocked?: string;
  /** Missing when nobody from the mailing list is printed. */
  who?: WhoPrintsProps;
  /** What to check before printing, if anything. */
  warnings?: ReactNode;
}

/** Such as "35 labels on 2 sheets". Blank labels don't count. */
function describeLabelCount({ pages }: LayoutResult): string {
  const labels = pages.flatMap((page) => page.labels ?? []).filter(({ lines }) => lines).length;
  return `${labels} ${labels === 1 ? 'label' : 'labels'} on ${pages.length} ${pages.length === 1 ? 'sheet' : 'sheets'}`;
}

export function PrintPanel(props: PrintPanelProps) {
  const { layout, font, format, ready, blocked, who, warnings } = props;
  const downloadButton = useRef<HTMLButtonElement>(null);
  const [status, setStatus] = useState<'idle' | 'working' | 'failed'>('idle');

  async function download() {
    if (!ready || status === 'working' || !layout || !format || blocked) return;
    setStatus('working');
    try {
      await savePdf(layout, font, `addressed-${format.id}.pdf`);
      setStatus('idle');
    } catch {
      setStatus('failed');
    }
  }

  return (
    <section className={styles.panel} aria-labelledby="print-heading">
      <h2 id="print-heading">Print</h2>
      {who && (
        <WhoPrints
          {...who}
          onBackToEveryone={() => {
            who.onBackToEveryone();
            // The button that was pressed is about to disappear.
            downloadButton.current?.focus();
          }}
        />
      )}
      <Button
        ref={downloadButton}
        variant="primary"
        aria-disabled={!ready || status === 'working' || !!blocked}
        aria-describedby={blocked ? 'print-blocked' : undefined}
        onClick={download}
      >
        Download PDF
      </Button>
      {status === 'failed' && (
        <p role="alert" className={styles.error}>
          The PDF couldn’t be created. Check your connection, then try again.
        </p>
      )}
      {blocked && (
        <p id="print-blocked" className={styles.error}>
          {blocked}
        </p>
      )}
      {layout && format?.kind === 'labelSheet' && !blocked && (
        <p className={styles.count}>{describeLabelCount(layout)}</p>
      )}
      {warnings}
      <p className={styles.intro}>In your print dialog, choose:</p>
      <dl className={styles.settings}>
        <div>
          <dt>Scale</dt>
          <dd>Print at Actual size / 100%</dd>
        </div>
        <div>
          <dt>Paper size</dt>
          <dd>
            {format ? describePaper(format) : 'Needs a valid size'}
          </dd>
        </div>
      </dl>
    </section>
  );
}
