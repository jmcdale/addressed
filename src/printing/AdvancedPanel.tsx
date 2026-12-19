import { useId } from 'react';
import { Button } from '../app/Button';
import { CUSTOM_ENVELOPE_ID, standardFormats } from '../core/formats';
import { describeNudge, NUDGE_LIMIT, noNudge, type Nudge } from '../core/nudge';
import styles from './AdvancedPanel.module.css';

interface AdvancedPanelProps {
  formatId: string;
  nudge: Nudge;
  onNudgeChange: (nudge: Nudge) => void;
}

/** Settings that most people never need. */
export function AdvancedPanel({ formatId, nudge, onNudgeChange }: AdvancedPanelProps) {
  const id = useId();
  const summary = describeNudge(nudge);
  return (
    <section className={styles.panel} aria-labelledby={`${id}-heading`}>
      <details>
        <summary>
          <h2 id={`${id}-heading`}>Advanced</h2>
        </summary>
        <div className={styles.content}>
          <header className={styles.header}>
            <h3 id={`${id}-nudge`}>Printer nudge</h3>
            <Button variant="link" aria-label="Reset printer nudge" onClick={() => onNudgeChange(noNudge)}>
              Reset
            </Button>
          </header>
          <p className={styles.hint}>
            If a test print is slightly off, move everything to correct it. Only for{' '}
            {describeFormats(formatId)}.
          </p>
          <div role="group" aria-labelledby={`${id}-nudge`} className={styles.sliders}>
            <NudgeSlider
              label="Horizontal"
              ends={['Left', 'Right']}
              value={nudge.right}
              description={describeNudge({ ...noNudge, right: nudge.right })}
              onChange={(right) => onNudgeChange({ ...nudge, right })}
            />
            <NudgeSlider
              label="Vertical"
              ends={['Down', 'Up']}
              value={nudge.up}
              description={describeNudge({ ...noNudge, up: nudge.up })}
              onChange={(up) => onNudgeChange({ ...nudge, up })}
            />
          </div>
        </div>
      </details>
      {summary && <p className={styles.inUse}>Printer nudge: {summary}</p>}
    </section>
  );
}

function describeFormats(formatId: string): string {
  if (formatId === CUSTOM_ENVELOPE_ID) return 'custom envelopes, whatever their size';
  const format = standardFormats.find(({ id }) => id === formatId);
  return `${format?.name} ${format?.kind === 'labelSheet' ? 'labels' : 'envelopes'}`;
}

interface NudgeSliderProps {
  label: string;
  /** What the slider's left and right ends do. */
  ends: [string, string];
  value: number;
  /** Empty at zero. */
  description: string;
  onChange: (inches: number) => void;
}

function NudgeSlider({ label, ends, value, description, onChange }: NudgeSliderProps) {
  const id = useId();
  return (
    <div>
      <div className={styles.labelAndValue}>
        <label htmlFor={id}>{label}</label>
        <span aria-hidden="true">{description || 'None'}</span>
      </div>
      <input
        id={id}
        className={styles.slider}
        type="range"
        min={-NUDGE_LIMIT}
        max={NUDGE_LIMIT}
        step={0.01}
        value={value}
        aria-valuetext={description.replace(' in ', ' inches ') || 'None'}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <div className={styles.ends} aria-hidden="true">
        <span>{ends[0]}</span>
        <span>{ends[1]}</span>
      </div>
    </div>
  );
}
