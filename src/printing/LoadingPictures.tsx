import type { ReactNode } from 'react';
import { labelsPerSheet, type Format, type LabelSheetFormat } from '../core/formats';
import type { LoadingInstruction, PageEdge } from '../core/loadingGuide';
import styles from './LoadingPictures.module.css';

/** Clockwise turns, in degrees, that bring a page's top edge to each place. */
const turns = { ahead: 0, right: 90, behind: 180, left: -90 };
const places = ['ahead', 'right', 'behind', 'left'] as const;

interface Size {
  width: number;
  height: number;
}

/** The format's shape, as large as fits within the room. */
function fit({ widthInches, heightInches }: Format, room: Size): Size {
  const scale = Math.min(room.width / widthInches, room.height / heightInches);
  return { width: widthInches * scale, height: heightInches * scale };
}

/** How to load the paper: what someone sees looking down at the tray, with the printer ahead. */
export function LoadingPicture(props: { format: Format; instruction: LoadingInstruction }) {
  const { format, instruction } = props;
  const { printedSide, edges, sentence, detail } = instruction;
  const topAt = places.find((place) => edges[place] === 'top')!;
  const turn = turns[topAt];
  const sideways = turn % 180 !== 0;
  const room = { width: 104, height: 72 };
  const size = fit(format, sideways ? { width: room.height, height: room.width } : room);
  const seen = sideways ? { width: size.height, height: size.width } : size;
  const onLabels = format.kind === 'labelSheet';
  // The word stays upright, just inside the sheet's top edge.
  const top = {
    ahead: { x: 0, y: -seen.height / 2 + 14 },
    behind: { x: 0, y: seen.height / 2 - 6 },
    right: { x: seen.width / 2 - 14, y: 4 },
    left: { x: -seen.width / 2 + 14, y: 4 },
  }[topAt];

  return (
    <Tray
      label={`Seen from above, with the printer ahead. ${sentence}. ${detail}`}
      height={48 + seen.height}
    >
      <path className={styles.way} d="M56 41 V28 M50 33 L56 26.5 L62 33" />
      <g transform={`translate(56 ${46 + seen.height / 2})`}>
        <g transform={`rotate(${turn})`} className={printedSide === 'down' ? styles.back : undefined}>
          <Face format={format} printedSide={printedSide} {...size} />
        </g>
        {onLabels && (
          <text className={styles.top} {...top}>
            Top
          </text>
        )}
        <path className={styles.first} d={`M${-seen.width / 2} ${-seen.height / 2} h${seen.width}`} />
      </g>
    </Tray>
  );
}

/** The side of the paper that faces up. */
function Face({ format, printedSide, ...size }: Size & { format: Format; printedSide: 'up' | 'down' }) {
  if (format.kind === 'labelSheet') {
    return printedSide === 'up' ? <SheetFront format={format} {...size} /> : <Paper {...size} />;
  }
  return printedSide === 'up' ? <EnvelopeFront {...size} /> : <EnvelopeBack {...size} />;
}

/** Drawing the arrow: on the side facing up, pointing into the printer. */
export function DrawArrowPicture({ format }: { format: Format }) {
  const { width, height } = fit(format, { width: 104, height: 80 });
  return (
    <Tray
      label="Seen from above: a blank side facing up in the tray, with an arrow drawn on it that points into the printer."
      height={28 + height}
    >
      <g transform={`translate(56 ${26 + height / 2})`}>
        <Paper width={width} height={height} />
        <PenArrow length={Math.min(44, height * 0.66)} />
      </g>
    </Tray>
  );
}

function Tray({ label, height, children }: { label: string; height: number; children: ReactNode }) {
  return (
    <svg className={styles.picture} viewBox={`0 0 112 ${height}`} role="img" aria-label={label}>
      <rect className={styles.printer} x="2" y="1" width="108" height="20" rx="4" />
      <text className={styles.printerName} x="56" y="15">
        Printer
      </text>
      {children}
    </svg>
  );
}

/** Both sides of the test print, one above the other, with the arrow on one of them. */
export function ArrowSidePicture({ format, same }: { format: Format; same: boolean }) {
  const size = fit(format, { width: 92, height: 62 });
  const arrow = <PenArrow length={Math.min(34, size.height * 0.6)} />;
  const offset = size.width * 0.3;
  return (
    <svg className={styles.picture} viewBox="0 0 220 92" aria-hidden="true">
      <g transform="translate(56 34)">
        <Printing {...size} />
        {same && <g transform={`translate(${offset} 0)`}>{arrow}</g>}
      </g>
      <g transform="translate(164 34)" className={styles.back}>
        <Paper {...size} />
        {!same && arrow}
      </g>
      <text className={styles.caption} x="56" y="84">
        Printed side
      </text>
      <text className={styles.caption} x="164" y="84">
        Other side
      </text>
    </svg>
  );
}

/** The printed side with the address upright, and the arrow pointing to one edge. */
export function ArrowEdgePicture(props: { format: Format; edge: PageEdge; arrowOnBack: boolean }) {
  const { format, edge, arrowOnBack } = props;
  const size = fit(format, { width: 112, height: 80 });
  const { width, height } = size;
  const turn = { top: 0, right: 90, bottom: 180, left: -90 }[edge];
  const sideways = turn % 180 !== 0;
  const away = (sideways ? width : height) / 2;
  const along = sideways ? height : width;
  return (
    <svg className={styles.picture} viewBox="0 0 120 88" aria-hidden="true">
      <g transform="translate(60 44)">
        <Printing {...size} />
        <g transform={`rotate(${turn})`}>
          <path className={styles.first} d={`M${-along / 2} ${-away} h${along}`} />
          <g transform={`translate(0 ${-away + 14})`} className={arrowOnBack ? styles.through : undefined}>
            <PenArrow length={20} />
          </g>
        </g>
      </g>
    </svg>
  );
}

/** What the user draws. Points up, around the middle. */
function PenArrow({ length }: { length: number }) {
  const tip = -length / 2;
  const head = Math.min(9, length * 0.35);
  return (
    <>
      <path className={styles.pen} d={`M0 ${length / 2} V${tip}`} />
      <path className={styles.penHead} d={`M${-head} ${tip + head} L0 ${tip} L${head} ${tip + head}`} />
    </>
  );
}

// Each face is drawn upright around the middle.

function Paper({ width, height }: Size) {
  return (
    <rect
      className={styles.paper}
      x={-width / 2}
      y={-height / 2}
      width={width}
      height={height}
      rx="1.5"
    />
  );
}

/** A test print has one address, whatever it's printed on. */
function Printing({ width, height }: Size) {
  const x = -width * 0.17;
  return (
    <>
      <Paper width={width} height={height} />
      <path className={styles.address} d={`M${x} -5 h${width * 0.32} M${x} 0 h${width * 0.38} M${x} 5 h${width * 0.28}`} />
    </>
  );
}

function EnvelopeFront({ width, height }: Size) {
  const stamp = Math.min(width, height) * 0.2;
  const left = -width / 2 + 5;
  const top = -height / 2 + 6;
  return (
    <>
      <Printing width={width} height={height} />
      <path className={styles.sender} d={`M${left} ${top} h${width * 0.2} M${left} ${top + 3.5} h${width * 0.16}`} />
      <rect className={styles.stamp} x={width / 2 - 4 - stamp} y={-height / 2 + 4} width={stamp} height={stamp * 1.15} />
    </>
  );
}

/** The flap is hinged along the top edge. */
function EnvelopeBack({ width, height }: Size) {
  const x = width / 2;
  const y = height / 2;
  const tip = -y + Math.min(height * 0.58, width * 0.5);
  return (
    <>
      <Paper width={width} height={height} />
      <path className={styles.seam} d={`M${-x} ${y} L${-x * 0.25} ${tip * 0.5} M${x} ${y} L${x * 0.25} ${tip * 0.5}`} />
      <path className={styles.flap} d={`M${-x} ${-y} L${-x * 0.1} ${tip - 2} Q0 ${tip} ${x * 0.1} ${tip - 2} L${x} ${-y} Z`} />
    </>
  );
}

function SheetFront({ format, width, height }: Size & { format: LabelSheetFormat }) {
  const { columns, rows } = format;
  const across = width * 0.96;
  const down = height * 0.9;
  return (
    <>
      <Paper width={width} height={height} />
      {Array.from({ length: labelsPerSheet(format) }, (_, index) => (
        <rect
          key={index}
          className={styles.label}
          x={-across / 2 + ((index % columns) * across) / columns + 0.7}
          y={-down / 2 + (Math.floor(index / columns) * down) / rows + 0.6}
          width={across / columns - 1.4}
          height={down / rows - 1.2}
          rx="1"
        />
      ))}
    </>
  );
}
