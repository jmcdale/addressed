import { useState } from 'react';
import { clearMyData } from '../storage/clearMyData';
import { Button } from './Button';
import { ConfirmDialog } from './ConfirmDialog';

export function ClearMyData() {
  const [asking, setAsking] = useState(false);

  async function clear() {
    await clearMyData();
    // Start again from nothing, so that nothing typed or chosen lingers in memory either.
    window.location.reload();
  }

  return (
    <>
      <Button variant="link" onClick={() => setAsking(true)}>
        Clear my data
      </Button>
      {asking && (
        <ConfirmDialog
          title="Clear your data?"
          confirmLabel="Clear my data"
          failureMessage="Some of your data couldn’t be removed. Try again, or clear this site’s data in your browser’s settings."
          onConfirm={clear}
          onClose={() => setAsking(false)}
        >
          <p>
            This removes your mailing list, any fonts you’ve loaded and everything else Addressed
            remembers on this device. It can’t be undone, so make sure you still have your own copy
            of the addresses.
          </p>
          <p>PDFs you’ve downloaded stay where you saved them.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
