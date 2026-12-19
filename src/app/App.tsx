import { useMemo, useRef, useState } from 'react';
import { a7 } from '../core/formats';
import { layout, type Style } from '../core/layout';
import type { Recipient } from '../core/recipient';
import { poppins } from '../fonts/bundledFonts';
import { useAddressFont } from '../fonts/useAddressFont';
import { MailingListPanel } from '../mailing-list/MailingListPanel';
import { sampleRecipients } from '../mailing-list/sampleRecipients';
import { PreviewPanel } from '../preview/PreviewPanel';
import { PrintPanel } from '../printing/PrintPanel';
import { Welcome } from '../welcome/Welcome';
import styles from './App.module.css';

const defaultStyle: Style = { size: 14 };

export function App() {
  const [mailingList, setMailingList] = useState<Recipient[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const format = a7;
  const style = defaultStyle;
  const fontState = useAddressFont(poppins);
  const font = fontState.status === 'ready' ? fontState.font : undefined;

  // The one layout result that the preview and the PDF both draw.
  const result = useMemo(
    () => font && layout({ recipients: mailingList, format, style, font }),
    [mailingList, format, style, font],
  );

  const pages = result?.pages ?? [];
  const selectedPage = pages.findIndex((page) => page.recipientIds.some((id) => id === selectedId));
  const pageIndex = Math.max(selectedPage, 0);

  const main = useRef<HTMLElement>(null);
  function replaceMailingList(recipients: Recipient[]) {
    setMailingList(recipients);
    setSelectedId(recipients[0]?.id);
    // The button that was pressed is about to disappear, so move focus somewhere sensible.
    main.current?.focus();
  }

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <h1>Addressed</h1>
      </header>
      <main ref={main} tabIndex={-1} className={styles.main}>
        {fontState.status === 'failed' && (
          <p role="alert" className={styles.alert}>
            The address font couldn’t be loaded. Check your connection, then reload the page.
          </p>
        )}
        {mailingList.length === 0 ? (
          <Welcome
            font={font}
            style={style}
            onTrySample={() => replaceMailingList(sampleRecipients)}
          />
        ) : (
          <div className={styles.workspace}>
            <MailingListPanel
              mailingList={mailingList}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
            {result && font && (
              <>
                <PreviewPanel
                  layout={result}
                  font={font}
                  pageIndex={pageIndex}
                  onPageChange={(index) => setSelectedId(pages[index]?.recipientIds[0])}
                />
                {/* Format and style controls belong here too, each as its own panel. */}
                <div className={styles.controls}>
                  <PrintPanel layout={result} font={font} format={format} />
                </div>
              </>
            )}
          </div>
        )}
      </main>
      <footer className={styles.footer}>
        {mailingList.length > 0 && <p>Your addresses never leave your device.</p>}
        <p>
          Addresses set in {poppins.name} (<a href={poppins.licenseUrl}>font license</a>)
        </p>
      </footer>
    </div>
  );
}
