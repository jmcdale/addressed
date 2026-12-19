import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '../app/Button';
import { CUSTOM_ENVELOPE_ID, describePaper, type Format } from '../core/formats';
import {
  loadingInstruction,
  pageEdges,
  type LoadingAnswers,
  type PageEdge,
} from '../core/loadingGuide';
import {
  ArrowEdgePicture,
  ArrowSidePicture,
  DrawArrowPicture,
  LoadingPicture,
} from './LoadingPictures';
import styles from './LoadingGuide.module.css';

interface LoadingGuideSetupProps {
  format: Format;
  testPrint: ReactNode;
  /** Called once both questions are answered. Until then an earlier guide is kept. */
  onFinish: (answers: LoadingAnswers) => void;
  onClose: () => void;
}

type Step = 'print' | 'side' | 'edge' | 'result';

/** Learns from a test print which way to load the printer. Open for as long as it's rendered. */
export function LoadingGuideSetup({ format, testPrint, onFinish, onClose }: LoadingGuideSetupProps) {
  const [step, setStep] = useState<Step>('print');
  const [arrowSide, setArrowSide] = useState<LoadingAnswers['arrowSide']>();
  const [arrowEdge, setArrowEdge] = useState<PageEdge>();
  const [unanswered, setUnanswered] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const onLabels = format.kind === 'labelSheet';
  const paper = onLabels ? 'sheet' : 'envelope';

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element?.open) element?.showModal();
    return () => element?.close();
  }, []);

  // Reads out each new step, and starts it from the top.
  useEffect(() => heading.current?.focus(), [step]);

  function goTo(next: Step) {
    setUnanswered(false);
    setStep(next);
  }

  function finish() {
    if (!arrowSide || !arrowEdge) return setUnanswered(true);
    onFinish({ arrowSide, arrowEdge });
    goTo('result');
  }

  const title = (stepNumber: number | undefined, text: string) => (
    <header>
      {stepNumber && <p className={styles.step}>Step {stepNumber} of 3</p>}
      <h2 ref={heading} id={`${id}-heading`} tabIndex={-1}>
        {text}
      </h2>
    </header>
  );
  const missing = unanswered && (
    <p role="alert" className={styles.problem}>
      Choose the picture that matches your test print.
    </p>
  );

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={`${id}-heading`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {step === 'print' && (
        <>
          <div className={styles.body}>
            {title(1, 'Mark one, then print on it')}
            <p>One test print shows which way your printer needs {onLabels ? 'sheets' : 'envelopes'}.</p>
            <div className={styles.print}>
              <DrawArrowPicture format={format} />
              <ol className={styles.todo}>
                <li>
                  Put one {onLabels ? 'sheet of plain paper' : 'blank envelope'} in the tray, the way
                  you’d usually load it. Either side can face up.
                </li>
                <li>
                  On the side facing up, <strong>draw an arrow pointing the way it feeds in</strong>.
                </li>
                <li>
                  Print the test on that {paper}. In your print dialog, choose Actual size / 100% and{' '}
                  {describePaper(format)}.
                  {testPrint}
                </li>
              </ol>
            </div>
          </div>
          <div className={styles.actions}>
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="primary" onClick={() => goTo('side')}>
              I have my test print
            </Button>
          </div>
        </>
      )}
      {step === 'side' && (
        <>
          <div className={styles.body}>
            {title(2, 'Is your arrow on the same side as the printing?')}
            <div role="radiogroup" aria-labelledby={`${id}-heading`} className={styles.choices}>
              {(['printed', 'other'] as const).map((side) => (
                <label key={side} className={styles.choice}>
                  <ArrowSidePicture format={format} same={side === 'printed'} />
                  <span>
                    <input
                      type="radio"
                      name={`${id}-side`}
                      checked={arrowSide === side}
                      onChange={() => {
                        setArrowSide(side);
                        setUnanswered(false);
                      }}
                    />
                    {side === 'printed' ? 'Yes, the same side' : 'No, the other side'}
                  </span>
                </label>
              ))}
            </div>
            {missing}
          </div>
          <div className={styles.actions}>
            <Button onClick={() => goTo('print')}>Back</Button>
            <Button variant="primary" onClick={() => (arrowSide ? goTo('edge') : setUnanswered(true))}>
              Next
            </Button>
          </div>
        </>
      )}
      {step === 'edge' && (
        <>
          <div className={styles.body}>
            {title(3, 'Which edge does your arrow point to?')}
            <p id={`${id}-how`}>
              {arrowSide === 'printed'
                ? 'Read the name printed along the edge that the arrow points to.'
                : `Put a finger on the edge that the arrow points to. Turn the ${paper} over, and read the name printed along the edge you’re touching.`}
            </p>
            <div
              role="radiogroup"
              aria-labelledby={`${id}-heading`}
              aria-describedby={`${id}-how`}
              className={`${styles.choices} ${styles.edges}`}
            >
              {pageEdges.map((edge) => (
                <label key={edge} className={styles.choice}>
                  <ArrowEdgePicture format={format} edge={edge} arrowOnBack={arrowSide === 'other'} />
                  <span>
                    <input
                      type="radio"
                      name={`${id}-edge`}
                      checked={arrowEdge === edge}
                      onChange={() => {
                        setArrowEdge(edge);
                        setUnanswered(false);
                      }}
                    />
                    {`${edge[0]!.toUpperCase()}${edge.slice(1)} edge`}
                  </span>
                </label>
              ))}
            </div>
            {missing}
          </div>
          <div className={styles.actions}>
            <Button onClick={() => goTo('side')}>Back</Button>
            <Button variant="primary" onClick={finish}>
              Show me how to load
            </Button>
          </div>
        </>
      )}
      {step === 'result' && arrowSide && arrowEdge && (
        <>
          <div className={styles.body}>
            {title(undefined, `Load your ${onLabels ? 'label sheets' : 'envelopes'} like this`)}
            <Result format={format} answers={{ arrowSide, arrowEdge }} />
          </div>
          <div className={styles.actions}>
            <Button variant="primary" onClick={onClose}>
              Done
            </Button>
          </div>
        </>
      )}
    </dialog>
  );
}

function Result({ format, answers }: { format: Format; answers: LoadingAnswers }) {
  const instruction = loadingInstruction(answers, format);
  return (
    <div className={styles.print}>
      <LoadingPicture format={format} instruction={instruction} />
      <div className={styles.explanation}>
        <p className={styles.sentence}>{instruction.sentence}</p>
        <p>{instruction.detail}</p>
        <p className={styles.small}>
          The picture is what you see looking down at the tray, with the printer ahead of you. You’ll
          find it beside the download from now on.
        </p>
        <p className={styles.small}>
          It only holds for the same printer, tray and print settings
          {format.id === CUSTOM_ENVELOPE_ID && ', and this envelope size'}. If any of them change,
          redo it.
        </p>
      </div>
    </div>
  );
}
