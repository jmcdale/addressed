import { Button } from '../app/Button';
import { startIndex } from '../core/inclusion';
import type { LayoutResult } from '../core/layout';
import { recipientName, type Recipient } from '../core/recipient';
import styles from './PreviewPanel.module.css';

interface NotPrintedProps {
  recipient: Recipient;
  mailingList: Recipient[];
  startId: string | undefined;
  layout: LayoutResult;
  onPageChange: (pageIndex: number) => void;
}

/** Stands in for the preview of a recipient who is left out, since the PDF has no page for them. */
export function NotPrinted(props: NotPrintedProps) {
  const { recipient, mailingList, startId, layout, onPageChange } = props;
  const position = mailingList.indexOf(recipient);
  const above = position < startIndex(mailingList, startId);
  // The nearest pages on either side, in list order.
  const before = new Set(mailingList.slice(0, position).map(({ id }) => id));
  const previous = layout.pages.findLastIndex(({ recipientIds }) =>
    recipientIds.some((id) => before.has(id)),
  );
  const next = layout.pages.findIndex(({ recipientIds }) =>
    recipientIds.some((id) => !before.has(id)),
  );

  return (
    <section className={styles.panel} aria-label="Preview">
      <div className={styles.empty}>
        <p>
          <strong className={styles.notPrinted}>{recipientName(recipient)}</strong>
          {above
            ? 'Above the start point, so not in the PDF.'
            : 'Skipped, so not in the PDF. Tick them on the mailing list to print them.'}
        </p>
      </div>
      <div className={styles.pager}>
        <Button
          aria-disabled={previous === -1}
          onClick={() => previous !== -1 && onPageChange(previous)}
        >
          <span aria-hidden="true">← </span>Previous
        </Button>
        <p role="status">Not in the PDF</p>
        <Button aria-disabled={next === -1} onClick={() => next !== -1 && onPageChange(next)}>
          Next<span aria-hidden="true"> →</span>
        </Button>
      </div>
    </section>
  );
}
