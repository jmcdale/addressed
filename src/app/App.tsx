import { useMemo, useRef, useState } from 'react';
import { layout } from '../core/layout';
import type { Recipient } from '../core/recipient';
import type { StyleKind } from '../core/style';
import { bundledFonts } from '../fonts/bundledFonts';
import { useAddressFont } from '../fonts/useAddressFont';
import { FormatPanel } from '../format/FormatPanel';
import { chosenFormat, rememberedFormat } from '../format/rememberedFormat';
import { rememberedReturnAddress } from '../format/rememberedReturnAddress';
import { ReturnAddressPanel } from '../format/ReturnAddressPanel';
import { ImportAddresses } from '../import/ImportAddresses';
import { MailingListPanel, type MailingListHandle } from '../mailing-list/MailingListPanel';
import { rememberedMailingList, rememberedStartPoint } from '../mailing-list/rememberedList';
import { sampleRecipients } from '../mailing-list/sampleRecipients';
import { NoPreview } from '../preview/NoPreview';
import { NotPrinted } from '../preview/NotPrinted';
import { PreviewPanel } from '../preview/PreviewPanel';
import { rememberedPreviewRecipient } from '../preview/rememberedRecipient';
import { PrintPanel } from '../printing/PrintPanel';
import { useRemembered, useSavingWorks } from '../storage/remembered';
import { rememberedStyles } from '../style/rememberedStyle';
import { StylePanel } from '../style/StylePanel';
import { Welcome } from '../welcome/Welcome';
import { Button } from './Button';
import { ClearMyData } from './ClearMyData';
import styles from './App.module.css';

export function App() {
  const [mailingList, setMailingList] = useRemembered(rememberedMailingList);
  const [startId, setStartId] = useRemembered(rememberedStartPoint);
  const [previewId, setPreviewId] = useRemembered(rememberedPreviewRecipient);
  const [importing, setImporting] = useState(false);
  const [formatChoice, setFormatChoice] = useRemembered(rememberedFormat);
  const [returnAddress, setReturnAddress] = useRemembered(rememberedReturnAddress);
  const savingWorks = useSavingWorks();
  // What was stored may no longer match the list.
  const selected = mailingList.find(({ id }) => id === previewId) ?? mailingList[0];
  const selectedId = selected?.id;
  const format = useMemo(() => chosenFormat(formatChoice), [formatChoice]);
  const styleKind: StyleKind = format?.kind ?? 'envelope';
  const [style, setStyle] = useRemembered(rememberedStyles[styleKind]);
  const chosenFont = bundledFonts.find(({ id }) => id === style.font) ?? bundledFonts[0]!;
  const { font, status: fontStatus, tryAgain } = useAddressFont(chosenFont);

  // The one layout result that the preview and the PDF both draw.
  const result = useMemo(
    () =>
      font &&
      format &&
      layout({ recipients: mailingList, startId, format, style, font, returnAddress }),
    [mailingList, startId, format, style, font, returnAddress],
  );

  const pages = result?.pages ?? [];
  const selectedPage = pages.findIndex((page) => page.recipientIds.some((id) => id === selectedId));
  const showPage = (index: number) => setPreviewId(pages[index]?.recipientIds[0]);

  const list = useRef<MailingListHandle>(null);
  const main = useRef<HTMLElement>(null);
  function replaceMailingList(recipients: Recipient[]) {
    setMailingList(recipients);
    setStartId(undefined);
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
        {fontStatus === 'failed' && (
          <p role="alert" className={styles.alert}>
            {chosenFont.name} couldn’t be loaded. Check your connection, then{' '}
            <Button variant="link" onClick={tryAgain}>
              try again
            </Button>{' '}
            or choose another font.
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
              // A new list starts without the search that was used on the old one.
              key={mailingList[0]?.id}
              ref={list}
              mailingList={mailingList}
              startId={startId}
              selectedId={selectedId}
              onSelect={setPreviewId}
              onChange={setMailingList}
              onStartFrom={setStartId}
              onImport={() => setImporting(true)}
            />
            {result && selected && selectedPage === -1 ? (
              <NotPrinted
                recipient={selected}
                mailingList={mailingList}
                startId={startId}
                layout={result}
                onPageChange={showPage}
              />
            ) : result && font ? (
              <PreviewPanel
                layout={result}
                font={font}
                pageIndex={selectedPage}
                onPageChange={showPage}
              />
            ) : format ? (
              // Holds the place of the preview until the font has loaded.
              <div />
            ) : (
              <NoPreview />
            )}
            <div className={styles.controls}>
              <div className={styles.settings}>
                <FormatPanel choice={formatChoice} onChange={setFormatChoice} />
                <ReturnAddressPanel returnAddress={returnAddress} onChange={setReturnAddress} />
                <StylePanel kind={styleKind} style={style} onChange={setStyle} />
              </div>
              {font && (
                <PrintPanel
                  layout={result}
                  font={font}
                  format={format}
                  ready={fontStatus === 'ready'}
                  mailingList={mailingList}
                  startId={startId}
                  onReveal={(id) => list.current?.reveal(id)}
                  onBackToEveryone={() => setStartId(undefined)}
                />
              )}
            </div>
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
          Addresses set in {chosenFont.name} (<a href={chosenFont.licenseUrl}>font license</a>)
        </p>
      </footer>
    </div>
  );
}
