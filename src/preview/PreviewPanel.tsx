import { useRef, type CSSProperties } from 'react';
import { Button } from '../app/Button';
import type { LayoutResult, LayoutWarning } from '../core/layout';
import { describeNudge, type Nudge } from '../core/nudge';
import { displayName } from '../core/recipient';
import type { AddressFont } from '../fonts/openFont';
import { Envelope } from './Envelope';
import { canFix } from '../core/warnings';
import { describeFix, describeProblem } from '../warnings/describeWarning';
import { FixButton } from '../warnings/FixButton';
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
  /** Has the app fix these warnings, which it `canFix`. */
  onFix: (warnings: LayoutWarning[]) => void;
}

export function PreviewPanel(props: PreviewPanelProps) {
  const { layout, font, nudge, pageIndex, onPageChange } = props;
  const { selectedId, startLabel, onStartLabelChange, onFix } = props;
  const panel = useRef<HTMLElement>(null);
  const shift = describeNudge(nudge);
  const count = layout.pages.length;
  const page = layout.pages[pageIndex];
  if (!page) return null;

  // Only about the selected recipient, as a sheet may have many more. The print panel lists them all.
  const warnings = layout.warnings.filter(
    (warning) =>
      warning.recipientId !== undefined &&
      warning.recipientId === selectedId &&
      page.recipientIds.includes(warning.recipientId),
  );
  function fix(fixed: LayoutWarning[]) {
    onFix(fixed);
    // The button that was pressed goes with its warning.
    panel.current?.focus();
  }
  const isFirst = pageIndex === 0;
  const isLast = pageIndex === count - 1;

  return (
    <section ref={panel} tabIndex={-1} className={styles.panel} aria-label="Preview">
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
        {warnings[0] && (
          <strong className={styles.name}>{displayName(warnings[0].name)}</strong>
        )}
        {warnings.map((warning) => (
          <p key={warning.type}>
            {describeProblem(warning)}.{' '}
            {/* More would push the pager out of the window. The print panel lists every fix, with its button. */}
            {warnings.length <= 2 && <span className={styles.fix}>{describeFix(warning)}</span>}
            {warnings.length <= 2 && canFix(warning) && (
              <>
                {' '}
                <FixButton warning={warning} className={styles.fixOne} onFix={fix} />
              </>
            )}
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
