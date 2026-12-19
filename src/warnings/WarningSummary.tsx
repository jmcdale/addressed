import { useId, useState } from 'react';
import { Button } from '../app/Button';
import type { LayoutWarning } from '../core/layout';
import { displayName } from '../core/recipient';
import { describeFix, describeProblem } from './describeWarning';
import styles from './warnings.module.css';

interface WarningSummaryProps {
  warnings: LayoutWarning[];
  /** Goes to a recipient's row in the list. */
  onReveal: (recipientId: string) => void;
  onGoToReturnAddress: () => void;
}

const groups: { title: string; types: LayoutWarning['type'][] }[] = [
  {
    title: 'Return address',
    types: ['return-address-does-not-fit', 'return-address-unsupported-characters'],
  },
  { title: 'Missing details', types: ['missing-fields'] },
  { title: 'Likely duplicates', types: ['likely-duplicate'] },
  { title: 'Characters not in this font', types: ['unsupported-characters'] },
  { title: 'Too long to fit', types: ['does-not-fit'] },
];
/** With more than this of one kind, the rest only show when asked for. */
const shownAtFirst = 5;

/** Counts the warnings beside the download. Opens to list them, with a link to each row. */
export function WarningSummary({ warnings, ...links }: WarningSummaryProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  if (warnings.length === 0) return null;
  return (
    <>
      <button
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
            return found.length > 0 && <Group key={title} title={title} warnings={found} {...links} />;
          })}
        </div>
      )}
    </>
  );
}

function Group(props: WarningSummaryProps & { title: string }) {
  const { title, warnings, onReveal, onGoToReturnAddress } = props;
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? warnings : warnings.slice(0, shownAtFirst);
  const fixes = new Set(warnings.map(describeFix));
  // Usually the same for the whole group, and then it's only said once.
  const sharedFix = fixes.size === 1 ? [...fixes][0] : undefined;

  return (
    <section>
      <h3>
        {title} <span className={styles.count}>{warnings.length}</span>
      </h3>
      {sharedFix && <p>{sharedFix}</p>}
      <ul>
        {shown.map((warning) => (
          <li key={`${warning.recipientId} ${warning.type}`}>
            <button
              type="button"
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
