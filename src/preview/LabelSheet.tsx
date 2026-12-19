import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import type { LayoutLabel, LayoutPage } from '../core/layout';
import type { AddressFont } from '../fonts/openFont';
import { PagePreview } from './PagePreview';
import styles from './LabelSheet.module.css';

interface LabelSheetProps {
  page: LayoutPage;
  labels: LayoutLabel[];
  font: AddressFont;
  selectedId: string | undefined;
  /** Counts from 1. */
  startLabel: number;
  /** Missing on later sheets, which are always used from the first label. */
  onStartLabelChange?: (startLabel: number) => void;
}

/** A sheet of labels, on which the start label can be chosen. */
export function LabelSheet(props: LabelSheetProps) {
  const { page, labels, font, selectedId, startLabel, onStartLabelChange } = props;
  const scroller = useRef<HTMLDivElement>(null);
  const columns = labels.filter(({ box }) => box.y === labels[0]?.box.y).length;

  // Bring the selected recipient's label into view. Scrolls only the sheet, never the page.
  useEffect(() => {
    const label = scroller.current?.querySelector('[data-selected="true"]');
    if (!scroller.current || !label) return;
    const visible = scroller.current.getBoundingClientRect();
    const { top, bottom, left, right } = label.getBoundingClientRect();
    if (top < visible.top) scroller.current.scrollTop -= visible.top - top;
    if (bottom > visible.bottom) scroller.current.scrollTop += bottom - visible.bottom;
    if (left < visible.left) scroller.current.scrollLeft -= visible.left - left;
    if (right > visible.right) scroller.current.scrollLeft += right - visible.right;
  }, [selectedId, page]);

  // Left and right already move between radio buttons. Up and down should follow the grid.
  function moveByRow(event: KeyboardEvent<HTMLElement>) {
    const rows = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!rows) return;
    event.preventDefault();
    const next = startLabel + rows * columns;
    if (next < 1 || next > labels.length) return;
    event.currentTarget.querySelectorAll('input')[next - 1]?.focus();
    onStartLabelChange?.(next);
  }

  const places = labels.map(({ box, recipientId, lines }, index) => {
    const number = index + 1;
    const style: CSSProperties = {
      left: `${(box.x / page.width) * 100}%`,
      top: `${((page.height - box.y - box.height) / page.height) * 100}%`,
      width: `${(box.width / page.width) * 100}%`,
      height: `${(box.height / page.height) * 100}%`,
    };
    const state = {
      'data-used': !!onStartLabelChange && number < startLabel,
      'data-selected': recipientId !== undefined && recipientId === selectedId,
    };
    return { number, style, state, name: `Label ${number}, ${lines?.[0] ?? 'blank'}` };
  });

  return (
    <div ref={scroller} className={styles.scroller} tabIndex={0} role="group" aria-label="Label sheet">
      <div className={styles.sheet} style={{ '--ratio': page.width / page.height } as CSSProperties}>
        {places.map(({ number, style, state }) => (
          <div key={number} className={styles.label} style={style} {...state} />
        ))}
        <div className={styles.print}>
          <PagePreview page={page} font={font} />
        </div>
        {onStartLabelChange && (
          <div role="radiogroup" aria-label="First unused label" onKeyDown={moveByRow}>
            {places.map(({ number, style, name }) => (
              <input
                key={number}
                type="radio"
                name="start-label"
                className={styles.choice}
                style={style}
                aria-label={name}
                checked={number === startLabel}
                onChange={() => onStartLabelChange(number)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
