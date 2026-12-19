import { Button } from '../app/Button';
import { includedRecipients, startIndex } from '../core/inclusion';
import { recipientName, type Recipient } from '../core/recipient';
import styles from './WhoPrints.module.css';

export interface WhoPrintsProps {
  mailingList: Recipient[];
  startId: string | undefined;
  /** False when the panel already counts what is printed, as it does for labels. */
  showCount: boolean;
  /** Goes to a recipient's row in the list. */
  onReveal: (recipientId: string) => void;
  onBackToEveryone: () => void;
}

/** Says beside the download who will be printed, so that nobody prints part of a list by mistake. */
export function WhoPrints(props: WhoPrintsProps) {
  const { mailingList, startId, showCount, onReveal, onBackToEveryone } = props;
  const count = includedRecipients(mailingList, startId).length;
  const index = startIndex(mailingList, startId);
  const start = mailingList[index];
  const hasStart = start !== undefined && start.id === startId;

  if (!hasStart && !(showCount && count > 0)) return null;
  return (
    <div className={styles.who}>
      {hasStart && (
        <div className={styles.start}>
          <p>
            Starting from{' '}
            <Button variant="link" className={styles.name} onClick={() => onReveal(start.id)}>
              {recipientName(start)}
            </Button>
            , <span className={styles.position}>{`${index + 1} of ${mailingList.length}`}</span>
          </p>
          <Button variant="link" onClick={onBackToEveryone}>
            Go back to everyone
          </Button>
        </div>
      )}
      {showCount && count > 0 && (
        <p className={styles.count}>
          Prints {count} of {mailingList.length} recipients
        </p>
      )}
    </div>
  );
}

/** Why the download is blocked when nobody is left to print. */
export function describeNobody(mailingList: Recipient[]): string {
  // Only worth going back to everyone if someone above the start point isn't skipped.
  return includedRecipients(mailingList, undefined).length > 0
    ? 'There’s nobody to print, because everyone from the start point on is skipped. Tick someone there, or go back to everyone.'
    : 'There’s nobody to print, because everyone is skipped. Tick someone on the mailing list.';
}
