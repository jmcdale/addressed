import { Button } from '../app/Button';
import type { LayoutWarning } from '../core/layout';
import { displayName } from '../core/recipient';
import { describeFixButton } from './describeWarning';

interface FixButtonProps {
  warning: LayoutWarning;
  className?: string;
  onFix: (warnings: LayoutWarning[]) => void;
}

/** Fixes one warning that the app `canFix`. Its name says who for, as there may be many. */
export function FixButton({ warning, className, onFix }: FixButtonProps) {
  const label = describeFixButton(warning);
  return (
    <Button
      className={className}
      aria-label={`${label} for ${displayName(warning.name)}`}
      onClick={() => onFix([warning])}
    >
      {label}
    </Button>
  );
}
