import { useRef, type ReactNode } from 'react';
import { Button } from '../app/Button';
import { describePaper, type Format } from '../core/formats';
import type { LayoutInput, LayoutResult } from '../core/layout';
import { loadingGuideKey } from '../core/loadingGuide';
import type { AddressFont } from '../fonts/openFont';
import { LoadingGuide } from './LoadingGuide';
import { TestPrint } from './TestPrint';
import { SAVE_FAILED, useSavePdf } from './useSavePdf';
import { WhoPrints, type WhoPrintsProps } from './WhoPrints';
import styles from './PrintPanel.module.css';

interface PrintPanelProps {
  /** Missing, like the format, while the chosen size can't be used. */
  layout: LayoutResult | undefined;
  /** What the layout was made from. The test print is made from the same. */
  layoutInput: LayoutInput | undefined;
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

/** Such as "6 of 8 recipients" or "35 labels on 2 sheets". Blank labels don't count. */
function describeCount({ pages }: LayoutResult, format: Format, who: WhoPrintsProps | undefined) {
  if (format.kind === 'envelope') return `${pages.length} of ${who?.mailingList.length} recipients`;
  const labels = pages.flatMap((page) => page.labels ?? []).filter(({ lines }) => lines).length;
  return `${labels} ${labels === 1 ? 'label' : 'labels'} on ${pages.length} ${pages.length === 1 ? 'sheet' : 'sheets'}`;
}

export function PrintPanel(props: PrintPanelProps) {
  const { layout, layoutInput, font, format, ready, blocked, who, warnings } = props;
  const downloadButton = useRef<HTMLButtonElement>(null);
  const { status, save } = useSavePdf();

  function download() {
    if (!ready || !layout || !format || blocked) return;
    save(layout, font, `addressed-${format.id}.pdf`);
  }

  return (
    <section className={styles.panel} aria-labelledby="print-heading">
      <div className={styles.summary}>
        <h2 id="print-heading">Print</h2>
        {blocked ? (
          <p id="print-blocked" className={styles.blocked}>
            {blocked}
          </p>
        ) : (
          layout &&
          format && <p className={styles.count}>{describeCount(layout, format, who)}</p>
        )}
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
        {warnings}
      </div>
      <div className={styles.steps}>
        {format && (
          <LoadingGuide
            // Changing the format starts again, rather than mixing up two guides.
            key={loadingGuideKey(format)}
            format={format}
            testPrint={
              <>
                <TestPrint
                  variant="secondary"
                  layoutInput={layoutInput}
                  font={font}
                  ready={ready && !blocked}
                />
                {blocked && <p className={styles.error}>{blocked}</p>}
              </>
            }
          />
        )}
        <div className={styles.dialog}>
          <p>In your print dialog, choose:</p>
          <dl>
            <div>
              <dt>Scale</dt>
              <dd>Actual size / 100%</dd>
            </div>
            <div>
              <dt>Paper</dt>
              <dd>{format ? describePaper(format) : 'Needs a valid size'}</dd>
            </div>
          </dl>
        </div>
        <div className={styles.download}>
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
              {SAVE_FAILED}
            </p>
          )}
          <TestPrint layoutInput={layoutInput} font={font} ready={ready && !blocked} />
        </div>
      </div>
    </section>
  );
}
