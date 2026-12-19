import { useLayoutEffect, useRef } from 'react';

/** For a dialog that is open for as long as it's rendered. */
export function useModal() {
  const dialog = useRef<HTMLDialogElement>(null);

  // Before anything else can happen, so that a quick key press can't reach the page behind.
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element?.open) element?.showModal();
    // Closing, rather than just disappearing, returns focus to where it was.
    return () => element?.close();
  }, []);

  return dialog;
}
