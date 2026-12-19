import { useMemo, useRef, useState } from 'react';
import { a7 } from '../core/formats';
import { layout, type Style } from '../core/layout';
import type { Recipient } from '../core/recipient';
import { poppins } from '../fonts/bundledFonts';
import { useAddressFont } from '../fonts/useAddressFont';
import { ImportAddresses } from '../import/ImportAddresses';
import { MailingListPanel } from '../mailing-list/MailingListPanel';
import { rememberedMailingList } from '../mailing-list/rememberedList';
import { sampleRecipients } from '../mailing-list/sampleRecipients';
import { PreviewPanel } from '../preview/PreviewPanel';
import { rememberedPreviewRecipient } from '../preview/rememberedRecipient';
import { PrintPanel } from '../printing/PrintPanel';
import { useRemembered, useSavingWorks } from '../storage/remembered';
import { Welcome } from '../welcome/Welcome';
import { ClearMyData } from './ClearMyData';
import styles from './App.module.css';

const defaultStyle: Style = { size: 14 };

export function App() {
  const [mailingList, setMailingList] = useRemembered(rememberedMailingList);
  const [previewId, setPreviewId] = useRemembered(rememberedPreviewRecipient);
  const [importing, setImporting] = useState(false);
  const savingWorks = useSavingWorks();
  // What was stored may no longer match the list.
  const selectedId = mailingList.some(({ id }) => id === previewId) ? previewId : mailingList[0]?.id;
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
    setPreviewId(recipients[0]?.id);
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
        {!savingWorks && (
          <p role="alert" className={styles.alert}>
            Your browser isn’t letting Addressed save your data. Everything still works, but your
            latest changes will be lost when you close or reload this page.
          </p>
        )}
        {mailingList.length === 0 ? (
          <Welcome
            font={font}
            style={style}
            onImport={() => setImporting(true)}
            onTrySample={() => replaceMailingList(sampleRecipients)}
          />
        ) : (
          <div className={styles.workspace}>
            <MailingListPanel
              mailingList={mailingList}
              selectedId={selectedId}
              onSelect={setPreviewId}
              onImport={() => setImporting(true)}
            />
            {result && font && (
              <>
                <PreviewPanel
                  layout={result}
                  font={font}
                  pageIndex={pageIndex}
                  onPageChange={(index) => setPreviewId(pages[index]?.recipientIds[0])}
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
      <ImportAddresses
        open={importing}
        onOpenChange={setImporting}
        currentCount={mailingList.length}
        onImport={(addresses) =>
          replaceMailingList(addresses.map((address) => ({ ...address, id: crypto.randomUUID() })))
        }
      />
      <footer className={styles.footer}>
        <div className={styles.data}>
          {mailingList.length > 0 && <p>Your addresses never leave your device.</p>}
          <ClearMyData />
        </div>
        <p>
          Addresses set in {poppins.name} (<a href={poppins.licenseUrl}>font license</a>)
        </p>
      </footer>
    </div>
  );
}
