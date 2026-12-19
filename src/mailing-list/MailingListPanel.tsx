import { useEffect, useRef } from 'react';
import { Button } from '../app/Button';
import { addressLines, type Recipient } from '../core/recipient';
import styles from './MailingListPanel.module.css';

interface MailingListPanelProps {
  mailingList: Recipient[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  onImport: () => void;
}

export function MailingListPanel(props: MailingListPanelProps) {
  const { mailingList, selectedId, onSelect, onImport } = props;
  const list = useRef<HTMLOListElement>(null);

  // Keep the selected row visible while stepping through the preview. Scrolls only the list:
  // scrollIntoView would also move the page when the panels are stacked.
  useEffect(() => {
    const row = list.current?.querySelector('[aria-current="true"]');
    if (!list.current || !row) return;
    const visible = list.current.getBoundingClientRect();
    const { top, bottom } = row.getBoundingClientRect();
    if (top < visible.top) list.current.scrollTop -= visible.top - top;
    if (bottom > visible.bottom) list.current.scrollTop += bottom - visible.bottom;
  }, [selectedId]);

  return (
    <section className={styles.panel} aria-labelledby="mailing-list-heading">
      <header className={styles.header}>
        <h2 id="mailing-list-heading">Mailing list</h2>
        <p>{mailingList.length === 1 ? '1 recipient' : `${mailingList.length} recipients`}</p>
        <Button variant="link" className={styles.import} onClick={onImport}>
          Import a new list
        </Button>
      </header>
      <ol ref={list} className={styles.list}>
        {mailingList.map((recipient) => {
          const [firstLine, ...otherLines] = addressLines(recipient);
          return (
            <li key={recipient.id}>
              <button
                type="button"
                className={styles.row}
                aria-current={recipient.id === selectedId}
                onClick={() => onSelect(recipient.id)}
              >
                <span className={styles.name}>{firstLine}</span>
                <span className={styles.address}>{otherLines.join(', ')}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
