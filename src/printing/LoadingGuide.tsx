import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '../app/Button';
import type { Format } from '../core/formats';
import { loadingGuideKey, loadingInstruction } from '../core/loadingGuide';
import { useRemembered } from '../storage/remembered';
import { LoadingGuideSetup } from './LoadingGuideSetup';
import { LoadingPicture } from './LoadingPictures';
import { rememberedLoadingGuides } from './rememberedLoadingGuides';
import styles from './LoadingGuide.module.css';

interface LoadingGuideProps {
  format: Format;
  /** The button that downloads a test print, with what stops it if anything does. */
  testPrint: ReactNode;
}

/** Says which way to load the printer, or offers to find out. */
export function LoadingGuide({ format, testPrint }: LoadingGuideProps) {
  const [guides, setGuides] = useRemembered(rememberedLoadingGuides);
  const [settingUp, setSettingUp] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const wasSettingUp = useRef(false);
  const key = loadingGuideKey(format);
  const answers = guides[key];
  const onLabels = format.kind === 'labelSheet';

  // The button that opened the setup may have been replaced by the one for redoing it.
  useEffect(() => {
    if (wasSettingUp.current && !settingUp) opener.current?.focus();
    wasSettingUp.current = settingUp;
  }, [settingUp]);

  const instruction = answers && loadingInstruction(answers, format);
  return (
    <div role="group" aria-label="Loading guide" className={styles.guide}>
      {instruction ? (
        <>
          <LoadingPicture format={format} instruction={instruction} />
          <div>
            <p className={styles.sentence}>{instruction.sentence}</p>
            <p className={styles.small}>{instruction.detail}</p>
            <p className={styles.small}>
              New printer, tray or settings?{' '}
              <Button
                ref={opener}
                variant="link"
                aria-label="Redo the loading guide"
                onClick={() => setSettingUp(true)}
              >
                Redo
              </Button>
            </p>
          </div>
        </>
      ) : (
        <div>
          <p className={styles.sentence}>Which way do {onLabels ? 'sheets' : 'envelopes'} go in?</p>
          <p className={styles.small}>
            Every printer is different.{' '}
            <Button ref={opener} variant="link" onClick={() => setSettingUp(true)}>
              Find out with one test print
            </Button>
          </p>
        </div>
      )}
      {settingUp && (
        <LoadingGuideSetup
          format={format}
          testPrint={testPrint}
          onFinish={(next) => setGuides({ ...guides, [key]: next })}
          onClose={() => setSettingUp(false)}
        />
      )}
    </div>
  );
}
