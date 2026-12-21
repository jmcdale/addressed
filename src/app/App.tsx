import { useMemo, useRef, useState } from 'react';
import { includedRecipients } from '../core/inclusion';
import { layout, type LayoutInput, type LayoutWarning } from '../core/layout';
import { noNudge } from '../core/nudge';
import type { Recipient } from '../core/recipient';
import { returnAddressLines } from '../core/returnAddress';
import { fixWarnings as fixRecipients } from '../core/warnings';
import { defaultStyles, type StyleKind } from '../core/style';
import { useAddressFont } from '../fonts/useAddressFont';
import { useChosenFont } from '../fonts/useChosenFont';
import { FormatPanel } from '../format/FormatPanel';
import { chosenFormat, rememberedFormat } from '../format/rememberedFormat';
import { rememberedLabelSheet } from '../format/rememberedLabelSheet';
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
import { AdvancedPanel } from '../printing/AdvancedPanel';
import { PrintPanel } from '../printing/PrintPanel';
import { rememberedNudges } from '../printing/rememberedNudges';
import { describeNobody } from '../printing/WhoPrints';
import { useRemembered, useSavingWorks } from '../storage/remembered';
import { rememberedStyles } from '../style/rememberedStyle';
import { StylePanel } from '../style/StylePanel';
import { ReturnAddressWarnings } from '../warnings/ReturnAddressWarnings';
import { WarningSummary } from '../warnings/WarningSummary';
import { Welcome } from '../welcome/Welcome';
import { Button } from './Button';
import { ClearMyData } from './ClearMyData';
import { useNewVersion } from './useNewVersion';
import styles from './App.module.css';

const noWarnings: LayoutWarning[] = [];

export function App() {
  const [mailingList, setMailingList] = useRemembered(rememberedMailingList);
  const [startId, setStartId] = useRemembered(rememberedStartPoint);
  const [previewId, setPreviewId] = useRemembered(rememberedPreviewRecipient);
  const [importing, setImporting] = useState(false);
  const [formatChoice, setFormatChoice] = useRemembered(rememberedFormat);
  const [returnAddress, setReturnAddress] = useRemembered(rememberedReturnAddress);
  const [labelSheet, setLabelSheet] = useRemembered(rememberedLabelSheet);
  const [nudges, setNudges] = useRemembered(rememberedNudges);
  const nudge = nudges[formatChoice.formatId] ?? noNudge;
  const savingWorks = useSavingWorks();
  // What was stored may no longer match the list.
  const selected = mailingList.find(({ id }) => id === previewId) ?? mailingList[0];
  const selectedId = selected?.id;
  const format = useMemo(() => chosenFormat(formatChoice), [formatChoice]);
  const styleKind: StyleKind = format?.kind ?? 'envelope';
  const [style, setStyle] = useRemembered(rememberedStyles[styleKind]);
  const { chosen: chosenFont, missing: fontMissing } = useChosenFont(
    style.font,
    defaultStyles[styleKind].font,
  );
  const { font, status: fontStatus, tryAgain } = useAddressFont(chosenFont);

  const changeToNewVersion = useNewVersion(fontStatus !== 'loading');

  const layoutInput = useMemo<LayoutInput | undefined>(
    () =>
      font &&
      format && {
        recipients: mailingList,
        startId,
        format,
        style,
        font,
        returnAddress,
        labelContent: labelSheet.content,
        startLabel: labelSheet.startLabel,
        nudge,
      },
    [mailingList, startId, format, style, font, returnAddress, labelSheet, nudge],
  );
  // The one layout result that the preview and the PDF both draw.
  const result = useMemo(() => layoutInput && layout(layoutInput), [layoutInput]);

  const warnings = result?.warnings ?? noWarnings;
  const warnedIds = useMemo(() => new Set(warnings.map(({ recipientId }) => recipientId)), [warnings]);

  const pages = result?.pages ?? [];
  const selectedPage = pages.findIndex((page) => page.recipientIds.some((id) => id === selectedId));
  const showPage = (index: number) => setPreviewId(pages[index]?.recipientIds[0]);

  const onLabels = format?.kind === 'labelSheet';
  const returnAddressLabels = onLabels && labelSheet.content === 'returnAddress';
  const needsReturnAddress = returnAddressLabels && returnAddressLines(returnAddress).length === 0;
  const nobody = !returnAddressLabels && includedRecipients(mailingList, startId).length === 0;
  const blocked = !format
    ? 'Correct the envelope size to download.'
    : needsReturnAddress
      ? 'Enter your return address to download.'
      : nobody
        ? describeNobody(mailingList)
        : undefined;
  // Someone who is left out has no envelope to show, but a sheet is still worth seeing.
  const notPrinted = selectedPage === -1 && (nobody || format?.kind === 'envelope');

  /** The first page after the selected recipient's place in the list, or else the last. */
  function nearestPage() {
    const position = mailingList.findIndex(({ id }) => id === selectedId);
    const after = new Set(mailingList.slice(position).map(({ id }) => id));
    const next = pages.findIndex((page) => page.recipientIds.some((id) => after.has(id)));
    return next === -1 ? pages.length - 1 : next;
  }

  function changeStartLabel(startLabel: number) {
    setLabelSheet({ ...labelSheet, startLabel });
    // Whoever was selected may move to another sheet, so stay on the first one.
    if (pages[0]?.recipientIds[0]) setPreviewId(pages[0].recipientIds[0]);
  }

  const returnAddressField = useRef<HTMLTextAreaElement>(null);
  function goToReturnAddress() {
    returnAddressField.current?.focus();
    // Focus alone may leave most of the field outside the part of the settings that shows.
    returnAddressField.current?.scrollIntoView({ block: 'nearest' });
  }
  const list = useRef<MailingListHandle>(null);
  const main = useRef<HTMLElement>(null);
  function fixWarnings(fixed: LayoutWarning[]) {
    setMailingList(fixRecipients(mailingList, fixed));
    // The button that was pressed goes with the last warning, and with the list of them.
    if (fixed.length === warnings.length) main.current?.focus();
  }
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
        <p role="status" className={styles.newVersion}>
          {/* Refreshing would lose what the browser refuses to save. The next visit brings it anyway. */}
          {changeToNewVersion && savingWorks && (
            <>
              A new version is ready.{' '}
              <Button variant="link" onClick={changeToNewVersion}>
                Refresh
              </Button>
            </>
          )}
        </p>
      </header>
      <main ref={main} tabIndex={-1} className={styles.main}>
        {fontMissing && chosenFont && mailingList.length > 0 && (
          <p role="alert" className={styles.alert}>
            The font you chose is no longer on this device, so {chosenFont.name} is used instead.
            Choose or load another font under Style, or{' '}
            <Button
              variant="link"
              onClick={() => {
                setStyle({ ...style, font: chosenFont.id });
                main.current?.focus();
              }}
            >
              keep {chosenFont.name}
            </Button>
            .
          </p>
        )}
        {fontStatus === 'failed' && chosenFont && (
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
            // The picture is of an envelope, whatever was printed last.
            style={styleKind === 'envelope' ? style : { ...defaultStyles.envelope, font: style.font }}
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
              printing={!returnAddressLabels}
              selectedId={selectedId}
              warnedIds={warnedIds}
              onSelect={setPreviewId}
              onChange={setMailingList}
              onStartFrom={setStartId}
              onImport={() => setImporting(true)}
            />
            <div className={styles.preview}>
              {needsReturnAddress ? (
                <NoPreview>
                  <p>A sheet of your return address will appear here.</p>
                  <Button onClick={goToReturnAddress}>
                    Enter your return address
                  </Button>
                </NoPreview>
              ) : result && selected && notPrinted ? (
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
                  nudge={nudge}
                  pageIndex={selectedPage === -1 ? nearestPage() : selectedPage}
                  onPageChange={showPage}
                  selectedId={selectedId}
                  startLabel={labelSheet.startLabel}
                  onStartLabelChange={changeStartLabel}
                  onFix={fixWarnings}
                />
              ) : (
                // Nothing while the first font loads.
                !format && (
                  <NoPreview>
                    <p>
                      Your envelope will appear here once its width and height are within the limits.
                    </p>
                  </NoPreview>
                )
              )}
            </div>
            <div className={styles.settings}>
              <FormatPanel
                choice={formatChoice}
                onChange={setFormatChoice}
                labelSheet={labelSheet}
                onLabelSheetChange={setLabelSheet}
              />
              {(!onLabels || returnAddressLabels) && (
                <ReturnAddressPanel
                  ref={returnAddressField}
                  returnAddress={returnAddress}
                  hint={
                    onLabels
                      ? 'Fills the sheet. Envelopes use the same address.'
                      : 'Optional. Printed small at the top left.'
                  }
                  onChange={setReturnAddress}
                >
                  <ReturnAddressWarnings warnings={warnings} />
                </ReturnAddressPanel>
              )}
              <StylePanel
                kind={styleKind}
                style={style}
                fontId={chosenFont?.id}
                onChange={setStyle}
              />
              <AdvancedPanel
                formatId={formatChoice.formatId}
                nudge={nudge}
                onNudgeChange={(next) => setNudges({ ...nudges, [formatChoice.formatId]: next })}
              />
            </div>
            {font && (
              <div className={styles.print}>
                <PrintPanel
                  layout={result}
                  layoutInput={layoutInput}
                  font={font}
                  ready={fontStatus === 'ready'}
                  blocked={blocked}
                  warnings={
                    <WarningSummary
                      warnings={warnings}
                      onReveal={(id) => list.current?.reveal(id)}
                      onGoToReturnAddress={goToReturnAddress}
                      onFix={fixWarnings}
                    />
                  }
                  // A sheet of the return address has nobody from the list on it.
                  who={
                    returnAddressLabels
                      ? undefined
                      : {
                          mailingList,
                          startId,
                          onReveal: (id) => list.current?.reveal(id),
                          onBackToEveryone: () => setStartId(undefined),
                        }
                  }
                />
              </div>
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
        {chosenFont && (
          <p>
            Addresses set in {chosenFont.name}
            {'licenseUrl' in chosenFont && (
              <>
                {' '}
                (<a href={chosenFont.licenseUrl}>font license</a>)
              </>
            )}
          </p>
        )}
      </footer>
    </div>
  );
}
