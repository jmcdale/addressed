import { useState } from 'react';
import { Button } from '../app/Button';
import type { Format } from '../core/formats';
import type { LayoutResult } from '../core/layout';
import type { AddressFont } from '../fonts/openFont';
import { savePdf } from './savePdf';
import styles from './PrintPanel.module.css';

interface PrintPanelProps {
  layout: LayoutResult;
  font: AddressFont;
  format: Format;
  /** False while the chosen font loads, when the layout still uses the previous one. */
  ready: boolean;
}

export function PrintPanel({ layout, font, format, ready }: PrintPanelProps) {
  const [status, setStatus] = useState<'idle' | 'working' | 'failed'>('idle');

  async function download() {
    if (!ready || status === 'working') return;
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
      <Button variant="primary" aria-disabled={!ready || status === 'working'} onClick={download}>
        Download PDF
      </Button>
      {status === 'failed' && (
        <p role="alert" className={styles.error}>
          The PDF couldn’t be created. Check your connection, then try again.
        </p>
      )}
      <p className={styles.intro}>In your print dialog, choose:</p>
      <dl className={styles.settings}>
        <div>
          <dt>Scale</dt>
          <dd>Print at Actual size / 100%</dd>
        </div>
        <div>
          <dt>Paper size</dt>
          <dd>
            {format.name}, {format.widthInches} × {format.heightInches} in
          </dd>
        </div>
      </dl>
    </section>
  );
}
