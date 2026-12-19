import type { CSSProperties } from 'react';
import { Button } from '../app/Button';
import type { LayoutResult } from '../core/layout';
import { describeNudge, type Nudge } from '../core/nudge';
import type { AddressFont } from '../fonts/openFont';
import { Envelope } from './Envelope';
import { LabelSheet } from './LabelSheet';
import { PagePreview } from './PagePreview';
import styles from './PreviewPanel.module.css';

interface PreviewPanelProps {
  layout: LayoutResult;
  font: AddressFont;
  /** Already part of the layout. Only explained here. */
  nudge: Nudge;
  pageIndex: number;
  onPageChange: (pageIndex: number) => void;
  selectedId: string | undefined;
  /** The first unused label on the first sheet, counting from 1. Only used for label sheets. */
  startLabel: number;
  onStartLabelChange: (startLabel: number) => void;
}

export function PreviewPanel(props: PreviewPanelProps) {
  const { layout, font, nudge, pageIndex, onPageChange } = props;
  const { selectedId, startLabel, onStartLabelChange } = props;
  const shift = describeNudge(nudge);
  const count = layout.pages.length;
  const page = layout.pages[pageIndex];
  if (!page) return null;

  const warnings = layout.warnings.filter(
    ({ recipientId }) => recipientId === undefined || page.recipientIds.includes(recipientId),
  );
  const isFirst = pageIndex === 0;
  const isLast = pageIndex === count - 1;

  return (
    <section className={styles.panel} aria-label="Preview">
      {page.labels ? (
        <>
          <div className={styles.startLabel}>
            {!isFirst ? (
              <p>Sheet {pageIndex + 1} is a new sheet. Only sheet 1 can be partly used.</p>
            ) : startLabel === 1 ? (
              <p>Using a partly used sheet? Choose its first unused label.</p>
            ) : (
              <>
                <p>
                  {startLabel === 2 ? 'Label 1 stays' : `Labels 1 to ${startLabel - 1} stay`} blank
                  on this sheet.
                </p>
                <Button variant="link" onClick={() => onStartLabelChange(1)}>
                  Use a full sheet
                </Button>
              </>
            )}
          </div>
          <LabelSheet
            key={pageIndex}
            page={page}
            labels={page.labels}
            font={font}
            selectedId={selectedId}
            startLabel={startLabel}
            onStartLabelChange={isFirst ? onStartLabelChange : undefined}
          />
        </>
      ) : (
        <div
          className={styles.stage}
          style={{ '--ratio': page.width / page.height } as CSSProperties}
        >
          <Envelope width={page.width} height={page.height}>
            <PagePreview page={page} font={font} />
          </Envelope>
        </div>
      )}
      <div aria-live="polite" className={styles.warnings}>
        {warnings.map((warning) => (
          <p key={warning.recipientId ?? warning.type}>
            <strong className={styles.name}>{warning.name}</strong>
            This address doesn’t fit, even at 8 pt, and may be cut off when printed. Shorten it, or
            choose a narrower font.
          </p>
        ))}
      </div>
      {shift && (
        <p className={styles.nudge}>
          Shown as in the PDF, moved {shift} to correct for your printer.
        </p>
      )}
      <div className={styles.pager}>
        <Button aria-disabled={isFirst} onClick={() => !isFirst && onPageChange(pageIndex - 1)}>
          <span aria-hidden="true">← </span>Previous
        </Button>
        <p role="status">
          {page.labels ? 'Sheet' : 'Envelope'} {pageIndex + 1} of {count}
        </p>
        <Button aria-disabled={isLast} onClick={() => !isLast && onPageChange(pageIndex + 1)}>
          Next<span aria-hidden="true"> →</span>
        </Button>
      </div>
    </section>
  );
}
