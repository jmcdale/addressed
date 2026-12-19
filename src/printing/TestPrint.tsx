import { Button } from '../app/Button';
import { layout, type LayoutInput } from '../core/layout';
import type { AddressFont } from '../fonts/openFont';
import styles from './PrintPanel.module.css';
import { SAVE_FAILED, useSavePdf } from './useSavePdf';

interface TestPrintProps {
  /** What the real PDF is laid out from. Missing while the chosen size can't be used. */
  layoutInput: LayoutInput | undefined;
  font: AddressFont;
  /** False while there is nothing to print, or while the chosen font loads. */
  ready: boolean;
}

/** Downloads one page with the first address, marked as a test and with each edge named. */
export function TestPrint({ layoutInput, font, ready }: TestPrintProps) {
  const { status, save } = useSavePdf();

  function download() {
    if (!ready || !layoutInput) return;
    const test = layout({ ...layoutInput, testPrint: true });
    save(test, font, `addressed-${layoutInput.format.id}-test.pdf`);
  }

  return (
    <div className={styles.test}>
      <Button
        variant="link"
        aria-disabled={!ready || !layoutInput || status === 'working'}
        onClick={download}
      >
        Download a test print
      </Button>
      <p className={styles.intro}>One page, to check the position first.</p>
      {status === 'failed' && (
        <p role="alert" className={styles.error}>
          {SAVE_FAILED}
        </p>
      )}
    </div>
  );
}
