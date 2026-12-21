import { useId, useRef, useState } from 'react';
import { Button } from '../app/Button';
import type { LayoutWarning } from '../core/layout';
import { displayName } from '../core/recipient';
import { canFix } from '../core/warnings';
import { describeFix, describeProblem } from './describeWarning';
import { FixButton } from './FixButton';
import styles from './warnings.module.css';

interface WarningSummaryProps {
  warnings: LayoutWarning[];
  /** Goes to a recipient's row in the list. */
  onReveal: (recipientId: string) => void;
  onGoToReturnAddress: () => void;
  /** Has the app fix these warnings, which it `canFix`. */
  onFix: (warnings: LayoutWarning[]) => void;
}

const groups: { title: string; types: LayoutWarning['type'][] }[] = [
  {
    title: 'Return address',
    types: ['return-address-does-not-fit', 'return-address-unsupported-characters'],
  },
  { title: 'Missing details', types: ['missing-fields'] },
  { title: 'Zip codes', types: ['short-zip'] },
  { title: 'Likely duplicates', types: ['likely-duplicate'] },
  { title: 'Characters not in this font', types: ['unsupported-characters'] },
  { title: 'Too long to fit', types: ['does-not-fit'] },
];
/** With more than this of one kind, the rest only show when asked for. */
const shownAtFirst = 5;

/** Counts the warnings beside the download. Opens to list them, with a link to each row. */
export function WarningSummary({ warnings, onFix, ...links }: WarningSummaryProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  if (warnings.length === 0) return null;

  function fix(fixed: LayoutWarning[]) {
    onFix(fixed);
    // The button that was pressed goes with its warning. Without any left, the app moves focus.
    if (fixed.length < warnings.length) toggle.current?.focus();
  }

  return (
    <>
      <button
        ref={toggle}
        type="button"
        className={styles.summary}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
      >
        {warnings.length} {warnings.length === 1 ? 'warning' : 'warnings'} to check
      </button>
      {open && (
        <div id={id} className={styles.groups}>
          {groups.map(({ title, types }) => {
            const found = warnings.filter(({ type }) => types.includes(type));
            return (
              found.length > 0 && (
                <Group key={title} title={title} warnings={found} onFix={fix} {...links} />
              )
            );
          })}
        </div>
      )}
    </>
  );
}

function Group(props: WarningSummaryProps & { title: string }) {
  const { title, warnings, onReveal, onGoToReturnAddress, onFix } = props;
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? warnings : warnings.slice(0, shownAtFirst);
  const fixes = new Set(warnings.map(describeFix));
  // Usually the same for the whole group, and then it's only said once.
  const sharedFix = fixes.size === 1 ? [...fixes][0] : undefined;
  const fixable = warnings.filter(canFix);

  return (
    <section>
      <h3>
        {title} <span className={styles.count}>{warnings.length}</span>
      </h3>
      {sharedFix && <p>{sharedFix}</p>}
      {fixable.length > 1 && (
        <Button variant="link" onClick={() => onFix(fixable)}>
          Fix all {fixable.length}
        </Button>
      )}
      <ul>
        {shown.map((warning) => (
          <li key={`${warning.recipientId} ${warning.type}`}>
            <button
              type="button"
              className={styles.reveal}
              onClick={() =>
                warning.recipientId === undefined
                  ? onGoToReturnAddress()
                  : onReveal(warning.recipientId)
              }
            >
              <span className={styles.name}>{displayName(warning.name)}</span>
              <span className={styles.problem}>{describeProblem(warning)}</span>
              {!sharedFix && <span className={styles.fix}>{describeFix(warning)}</span>}
            </button>
            {canFix(warning) && (
              <FixButton warning={warning} className={styles.fixOne} onFix={onFix} />
            )}
          </li>
        ))}
      </ul>
      {warnings.length > shownAtFirst && (
        <Button variant="link" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show fewer' : `Show all ${warnings.length}`}
        </Button>
      )}
    </section>
  );
}
