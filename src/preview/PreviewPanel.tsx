import { Button } from '../app/Button';
import type { LayoutResult } from '../core/layout';
import type { AddressFont } from '../fonts/openFont';
import { Envelope } from './Envelope';
import { PagePreview } from './PagePreview';
import styles from './PreviewPanel.module.css';

interface PreviewPanelProps {
  layout: LayoutResult;
  font: AddressFont;
  pageIndex: number;
  onPageChange: (pageIndex: number) => void;
}

export function PreviewPanel({ layout, font, pageIndex, onPageChange }: PreviewPanelProps) {
  const count = layout.pages.length;
  const page = layout.pages[pageIndex];
  if (!page) return null;

  const warnings = layout.warnings.filter(({ recipientId }) =>
    page.recipientIds.includes(recipientId),
  );
  const isFirst = pageIndex === 0;
  const isLast = pageIndex === count - 1;

  return (
    <section className={styles.panel} aria-label="Preview">
      <div
        className={styles.stage}
        // As large as fits in the window, above the pager and any warning.
        style={{
          maxWidth: `calc((100vh - ${warnings.length > 0 ? 24 : 17}rem) * ${page.width / page.height})`,
        }}
      >
        <Envelope width={page.width} height={page.height}>
          <PagePreview page={page} font={font} />
        </Envelope>
      </div>
      <div aria-live="polite" className={styles.warnings}>
        {warnings.map(({ recipientId, name }) => (
          <p key={recipientId}>
            <strong className={styles.name}>{name}</strong>
            This address doesn’t fit, even at 8 pt, and may be cut off when printed. Shorten it, or
            choose a narrower font.
          </p>
        ))}
      </div>
      <div className={styles.pager}>
        <Button aria-disabled={isFirst} onClick={() => !isFirst && onPageChange(pageIndex - 1)}>
          <span aria-hidden="true">← </span>Previous
        </Button>
        <p role="status">
          Envelope {pageIndex + 1} of {count}
        </p>
        <Button aria-disabled={isLast} onClick={() => !isLast && onPageChange(pageIndex + 1)}>
          Next<span aria-hidden="true"> →</span>
        </Button>
      </div>
    </section>
  );
}
