import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Ref,
} from 'react';
import { flushSync } from 'react-dom';
import { Button } from '../app/Button';
import { saveFile } from '../app/saveFile';
import { includedRecipients, startIndex } from '../core/inclusion';
import type { Recipient } from '../core/recipient';
import { exportCsv } from './exportCsv';
import { RecipientRow, rowButtonId, type RowActions } from './RecipientRow';
import { searchList } from './searchList';
import styles from './MailingListPanel.module.css';

export interface MailingListHandle {
  /** Selects a recipient and moves to their row, even if a search was hiding it. */
  reveal: (recipientId: string) => void;
}

interface MailingListPanelProps {
  ref?: Ref<MailingListHandle>;
  mailingList: Recipient[];
  startId: string | undefined;
  /** False while only the return address is printed, and nobody on the list. */
  printing: boolean;
  selectedId: string | undefined;
  /** Who has a warning. */
  warnedIds: Set<string | undefined>;
  onSelect: (id: string) => void;
  onChange: (mailingList: Recipient[]) => void;
  onStartFrom: (id: string | undefined) => void;
  onImport: () => void;
}

export function MailingListPanel(props: MailingListPanelProps) {
  const { ref, mailingList, startId, printing, selectedId, warnedIds, onSelect, onImport } = props;
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string>();
  const list = useRef<HTMLOListElement>(null);
  const afterList = useRef<HTMLDivElement>(null);

  // Moving on to someone else finishes editing.
  if (editingId !== undefined && editingId !== selectedId) setEditingId(undefined);

  const found = useMemo(
    () => new Set(searchList(mailingList, search).map(({ id }) => id)),
    [mailingList, search],
  );
  const searching = search.trim() !== '';
  const start = startIndex(mailingList, startId);
  const included = includedRecipients(mailingList, startId).length;

  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });
  const actions = useMemo<RowActions>(
    () => ({
      select: (id) => latest.current.onSelect(id),
      change: (changed) =>
        latest.current.onChange(
          latest.current.mailingList.map((each) => (each.id === changed.id ? changed : each)),
        ),
      edit(id, editing) {
        if (editing) latest.current.onSelect(id);
        setEditingId(editing ? id : undefined);
      },
      startFrom(id) {
        if (id !== undefined) latest.current.onSelect(id);
        latest.current.onStartFrom(id);
      },
    }),
    [],
  );

  useImperativeHandle(ref, () => ({
    reveal(id) {
      // The row has to be there before it can take focus.
      flushSync(() => {
        if (!found.has(id)) setSearch('');
        onSelect(id);
      });
      document.getElementById(rowButtonId(id))?.focus();
    },
  }));

  // Keep the selected row visible while stepping through the preview. Scrolls only the list:
  // scrollIntoView would also move the page when the panels are stacked.
  useEffect(() => {
    const row = list.current?.querySelector('[aria-current="true"]')?.closest('li');
    if (!list.current || !row) return;
    const visible = list.current.getBoundingClientRect();
    const { top, bottom } = row.getBoundingClientRect();
    if (top < visible.top) list.current.scrollTop -= visible.top - top;
    else if (bottom > visible.bottom) {
      list.current.scrollTop += Math.min(bottom - visible.bottom, top - visible.top);
    }
  }, [selectedId, startId, editingId]);

  return (
    <section className={styles.panel} aria-labelledby="mailing-list-heading">
      <header className={styles.header}>
        <h2 id="mailing-list-heading">Mailing list</h2>
        <p role="status">
          {printing ? `${included} of ${mailingList.length} to print` : 'Not printed now'}
        </p>
        <div className={styles.links}>
          <Button variant="link" onClick={onImport}>
            Import a new list
          </Button>
          <Button
            variant="link"
            onClick={() =>
              saveFile(
                new Blob([exportCsv(mailingList)], { type: 'text/csv' }),
                'addressed-mailing-list.csv',
              )
            }
          >
            Export CSV
          </Button>
        </div>
        <input
          type="search"
          className={styles.search}
          aria-label="Search the mailing list"
          placeholder="Search"
          autoComplete="off"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <p role="status" className={styles.found}>
          {searching &&
            (found.size === 0
              ? 'Nobody matches. '
              : `Showing ${found.size} of ${mailingList.length}. `)}
          {searching && 'The PDF isn’t affected.'}
        </p>
        <Button
          variant="link"
          className={styles.skipList}
          onClick={() => afterList.current?.focus()}
        >
          Skip past the list
        </Button>
      </header>
      <ol ref={list} className={styles.list}>
        {mailingList.map(
          (recipient, index) =>
            // A row being edited stays, even once it no longer matches.
            (found.has(recipient.id) || recipient.id === editingId) && (
              <RecipientRow
                key={recipient.id}
                recipient={recipient}
                selected={recipient.id === selectedId}
                editing={recipient.id === editingId}
                isStart={recipient.id === startId}
                above={index < start}
                warned={warnedIds.has(recipient.id)}
                actions={actions}
              />
            ),
        )}
      </ol>
      <div ref={afterList} tabIndex={-1} className={styles.afterList} />
    </section>
  );
}
