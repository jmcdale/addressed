import { useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

const AN_HOUR = 60 * 60 * 1000;

/**
 * Stores the whole app on this device, so that it works without a connection, and finds new
 * versions of it. Returns how to change to one, once it has been downloaded. Until then, or until
 * every tab has been closed, this version keeps working.
 */
export function useNewVersion(firstViewIsReady: boolean): (() => void) | undefined {
  const [ready, setReady] = useState(false);
  const started = useRef(false);
  const update = useRef<() => Promise<void>>(undefined);

  useEffect(() => {
    // Storing every font takes a few megabytes, which mustn't hold up what is on the screen.
    if (!firstViewIsReady || started.current) return;
    started.current = true;
    update.current = registerSW({
      onNeedRefresh() {
        setReady(true);
        // Also when Refresh is pressed in another tab, as this version's files are then gone.
        navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
      },
      onRegisteredSW(_url, registration) {
        // Browsers only look for a new version when a page opens, and a tab can stay open for days.
        if (registration) setInterval(() => registration.update().catch(() => {}), AN_HOUR);
      },
    });
  }, [firstViewIsReady]);

  return ready ? () => void update.current?.() : undefined;
}
