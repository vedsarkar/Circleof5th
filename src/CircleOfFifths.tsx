import { useState, type KeyboardEvent } from 'react';

/* ===========================================================================
 * Circle of Fifths — interactive music-theory wheel
 * ---------------------------------------------------------------------------
 * Three concentric rings, each divided into 12 equal 30° wedges (clock face).
 * Index 0 of every array sits at 12 o'clock and indices increase clockwise.
 *
 * Key idea behind the interaction:
 *   - The COLOR ZONES are painted once and never move. They are pinned to the
 *     physical 11 / 12 / 1 o'clock positions (plus the pink "vii°" at center).
 *   - Only the chord LABELS (and their invisible click targets) live in a
 *     rotating <g>. Clicking a chord accumulates a rotationAngle so that chord
 *     lands at 12 o'clock; the labels spin into the fixed colored zones, which
 *     instantly re-maps every scale degree.
 * ========================================================================= */

const MAJORS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'];
const MINORS = ['Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'Bbm', 'Fm', 'Cm', 'Gm', 'Dm'];
const DIMS = ['Bdim', 'F#dim', 'C#dim', 'G#dim', 'D#dim', 'A#dim', 'Fdim', 'Cdim', 'Gdim', 'Ddim', 'Adim', 'Edim'];

const CENTER = 300; // viewBox is 0 0 600 600
const SLICE = 30; // degrees per wedge
const POSITIONS = Array.from({ length: 12 }, (_, i) => i);

// Ring radii: r0 = inner edge, r1 = outer edge, label = chord-name radius,
// ext = radius for the small extension-options text (toward the outer rim).
const RING = {
  inner: { r0: 78, r1: 142, label: 110, ext: 134 },
  mid: { r0: 142, r1: 212, label: 177, ext: 205 },
  outer: { r0: 212, r1: 286, label: 249, ext: 276 },
} as const;

type RingName = keyof typeof RING;

// Palette tuned to the reference image.
const COLORS = {
  tonicOuter: '#83d7bd', // I  — teal-green   (12 o'clock, outer)
  domOuter: '#a9d9ec', //  V  — light blue   ( 1 o'clock, outer)
  subdomOuter: '#c4e89c', // IV — light green  (11 o'clock, outer)
  tonicMid: '#f8c984', // vi  — peach        (12 o'clock, middle)
  domMid: '#f3a552', // iii  — orange       ( 1 o'clock, middle)
  subdomMid: '#f4e28d', // ii  — light yellow (11 o'clock, middle)
  tonicInner: '#f6b4d0', // vii° — pink       (12 o'clock, inner)
  grayOuter: '#b4b4b4',
  grayMid: '#bababa',
  grayInner: '#c1c1c1',
  textDark: '#33403b',
  textMuted: '#5f5f5f',
};

/** Point on a circle of radius `r` at `deg` clockwise from 12 o'clock. */
const polar = (r: number, deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [CENTER + r * Math.sin(a), CENTER - r * Math.cos(a)];
};

/** SVG path for one annular wedge (donut slice) centered on slice `pos`. */
const wedgePath = (r0: number, r1: number, pos: number): string => {
  const a0 = pos * SLICE - SLICE / 2;
  const a1 = pos * SLICE + SLICE / 2;
  const [x0i, y0i] = polar(r0, a0);
  const [x0o, y0o] = polar(r1, a0);
  const [x1o, y1o] = polar(r1, a1);
  const [x1i, y1i] = polar(r0, a1);
  return (
    `M ${x0i} ${y0i} L ${x0o} ${y0o} ` +
    `A ${r1} ${r1} 0 0 1 ${x1o} ${y1o} L ${x1i} ${y1i} ` +
    `A ${r0} ${r0} 0 0 0 ${x0i} ${y0i} Z`
  );
};

/**
 * Open arc used as an invisible baseline for curved <textPath> labels. Drawn
 * clockwise (left -> right through the top) so the text reads upright and its
 * letters radiate outward, matching the wedge it sits in.
 */
const arcPath = (r: number, centerDeg: number, spanDeg: number): string => {
  const [x0, y0] = polar(r, centerDeg - spanDeg / 2);
  const [x1, y1] = polar(r, centerDeg + spanDeg / 2);
  return `M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}`;
};

/** Fixed fill for a wedge, decided purely by its physical clock position. */
const zoneFill = (ring: RingName, pos: number): string => {
  if (pos === 0) {
    return ring === 'outer' ? COLORS.tonicOuter : ring === 'mid' ? COLORS.tonicMid : COLORS.tonicInner;
  }
  if (pos === 1) {
    return ring === 'outer' ? COLORS.domOuter : ring === 'mid' ? COLORS.domMid : COLORS.grayInner;
  }
  if (pos === 11) {
    return ring === 'outer' ? COLORS.subdomOuter : ring === 'mid' ? COLORS.subdomMid : COLORS.grayInner;
  }
  return ring === 'outer' ? COLORS.grayOuter : ring === 'mid' ? COLORS.grayMid : COLORS.grayInner;
};

/** Is the wedge at this position inside an active (colored) zone? */
const isActive = (ring: RingName, pos: number): boolean =>
  ring === 'inner' ? pos === 0 : pos === 0 || pos === 1 || pos === 11;

const FLAT5 = 'm7\u266D5'; // "m7♭5" — half-diminished

/**
 * Extension options shown inside each active-container block when the toggle is
 * on. They are pinned to the harmonic-function POSITIONS (I, IV, V, ii, ...),
 * not to the chords: a given scale degree offers the same extensions in every
 * key, so these labels never rotate — the chords spin underneath them.
 */
const ANNOTATIONS: { ring: RingName; pos: number; text: string }[] = [
  { ring: 'outer', pos: 0, text: 'maj7, maj9, maj11, maj13 or 6' }, // I
  { ring: 'outer', pos: 11, text: 'maj7, maj9, maj13 or 6' }, //       IV
  { ring: 'outer', pos: 1, text: '7, 9, 11, sus4, 13' }, //            V
  { ring: 'mid', pos: 0, text: 'm7, m9, m11' }, //                     vi
  { ring: 'mid', pos: 11, text: 'm7, m9, m11, m6' }, //                ii
  { ring: 'mid', pos: 1, text: 'm7' }, //                              iii
  { ring: 'inner', pos: 0, text: `${FLAT5} (\u00B07)` }, //            vii°
];

/** Same extension rules for the diatonic chips, keyed by roman numeral. */
const extendChip = (roman: string, base: string, extended: boolean): string => {
  if (!extended) return base;
  if (roman === 'I' || roman === 'IV') return `${base}maj7`;
  if (roman === 'V') return `${base}7`;
  if (roman === 'vii°') return `${base.replace('dim', '')}${FLAT5}`;
  return `${base}7`; // ii, iii, vi (minor names already carry the "m")
};

/** Gently shrink long labels so they stay centered and never clip the wedge. */
const fitFont = (base: number, comfortable: number, text: string): number => {
  const len = [...text].length;
  return len <= comfortable ? base : Math.max(base * 0.66, (base * comfortable) / len);
};

const STYLES = `
.cof-root{
  --ink:#2d3a44;
  display:flex; flex-direction:column; align-items:center; gap:20px; width:100%;
  font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Inter, Helvetica, Arial, sans-serif;
}
.cof-stage{ width:100%; max-width:560px; }
.cof-svg{ width:100%; height:auto; display:block;
  filter: drop-shadow(0 16px 34px rgba(20,30,50,.16)); -webkit-tap-highlight-color: transparent; }
.cof-hit{ fill:transparent; cursor:pointer; transition: fill .18s ease; outline:none; }
.cof-hit:hover{ fill: rgba(255,255,255,.32); }
.cof-hit:focus-visible{ fill: rgba(255,255,255,.52); }
.cof-label{ pointer-events:none; user-select:none; transition: fill .45s ease, font-size .3s ease; font-family: inherit; }
.cof-ext{ pointer-events:none; transition: opacity .3s ease; }
.cof-ext text{ user-select:none; font-family: inherit; }
.cof-spin{ transition: transform .5s ease-in-out; transform-box: view-box; transform-origin: 300px 300px; will-change: transform; }
.cof-readout{ display:flex; flex-direction:column; align-items:center; gap:12px; width:100%; max-width:560px; }
.cof-chips{ display:flex; flex-wrap:wrap; gap:8px; justify-content:center; }
.cof-chip{ display:inline-flex; align-items:center; gap:7px; padding:5px 12px 5px 5px; border:1px solid;
  border-radius:999px; font-size:13px; font-weight:700; color:var(--ink); background:#fff; }
.cof-chip-roman{ display:inline-flex; align-items:center; justify-content:center; min-width:24px; height:22px;
  padding:0 6px; border-radius:999px; font-size:10.5px; font-weight:800; color:#2a3640; }
.cof-toggle{ display:inline-flex; align-items:center; gap:8px; padding:4px 11px 4px 5px; border:1px solid #d7dde3;
  border-radius:999px; background:#fff; cursor:pointer; font:inherit; color:#48535d;
  box-shadow:0 1px 2px rgba(20,30,50,.05); transition: border-color .2s ease, box-shadow .2s ease; }
.cof-toggle:hover{ border-color:#bfc8d1; box-shadow:0 2px 8px rgba(20,30,50,.09); }
.cof-toggle:focus-visible{ outline:2px solid #6aa9c9; outline-offset:2px; }
.cof-toggle-track{ position:relative; width:32px; height:18px; border-radius:999px; background:#cfd6dd;
  transition: background .25s ease; flex:none; }
.cof-toggle[aria-checked="true"] .cof-toggle-track{ background:#54bf9f; }
.cof-toggle-thumb{ position:absolute; top:3px; left:3px; width:12px; height:12px; border-radius:50%;
  background:#fff; box-shadow:0 1px 3px rgba(0,0,0,.28); transition: transform .25s cubic-bezier(.4,.1,.2,1); }
.cof-toggle[aria-checked="true"] .cof-toggle-thumb{ transform: translateX(14px); }
.cof-toggle-label{ font-size:11.5px; font-weight:700; letter-spacing:.005em; }
@media (max-width:520px){
  .cof-chip{ font-size:12px; }
}
`;

export default function CircleOfFifths() {
  // currentRootChord lives in `rootIndex`; the continuous spin lives in `rotation`.
  // `showExtended` is independent state, so toggling it never touches the spin.
  const [rootIndex, setRootIndex] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [showExtended, setShowExtended] = useState(false);

  /** Spin chord `i` to 12 o'clock by the shortest path (no clipping). */
  const rotateTo = (i: number) => {
    const screenPos = (((i - rootIndex) % 12) + 12) % 12; // 0..11 from top
    const deltaSlices = screenPos <= 6 ? -screenPos : 12 - screenPos;
    setRotation((prev) => prev + deltaSlices * SLICE);
    setRootIndex(i);
  };

  const onKey = (e: KeyboardEvent<SVGPathElement>, i: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      rotateTo(i);
    }
  };

  /** Current clock position (0..11) of chord index `i`. */
  const posOf = (i: number) => (((i - rootIndex) % 12) + 12) % 12;
  /** Array index that currently sits `n` slices clockwise from the tonic. */
  const at = (n: number) => (((rootIndex + n) % 12) + 12) % 12;

  const diatonic = [
    { roman: 'I', name: MAJORS[at(0)], color: COLORS.tonicOuter },
    { roman: 'ii', name: MINORS[at(-1)], color: COLORS.subdomMid },
    { roman: 'iii', name: MINORS[at(1)], color: COLORS.domMid },
    { roman: 'IV', name: MAJORS[at(-1)], color: COLORS.subdomOuter },
    { roman: 'V', name: MAJORS[at(1)], color: COLORS.domOuter },
    { roman: 'vi', name: MINORS[at(0)], color: COLORS.tonicMid },
    { roman: 'vii°', name: DIMS[at(0)], color: COLORS.tonicInner },
  ];

  return (
    <div className="cof-root">
      <style>{STYLES}</style>

      <div className="cof-stage">
        <svg className="cof-svg" viewBox="0 0 600 600" role="group" aria-label="Circle of fifths wheel">
          {/* ----- Static color zones (never rotate) ----- */}
          <g>
            {POSITIONS.map((pos) => (
              <g key={`bg-${pos}`}>
                <path d={wedgePath(RING.outer.r0, RING.outer.r1, pos)} fill={zoneFill('outer', pos)} stroke="#ffffff" strokeOpacity={0.5} strokeWidth={1.5} />
                <path d={wedgePath(RING.mid.r0, RING.mid.r1, pos)} fill={zoneFill('mid', pos)} stroke="#ffffff" strokeOpacity={0.5} strokeWidth={1.5} />
                <path d={wedgePath(RING.inner.r0, RING.inner.r1, pos)} fill={zoneFill('inner', pos)} stroke="#ffffff" strokeOpacity={0.5} strokeWidth={1.5} />
              </g>
            ))}
          </g>

          {/* Crisp outer edge */}
          <circle cx={CENTER} cy={CENTER} r={RING.outer.r1} fill="none" stroke="#9aa3ab" strokeOpacity={0.35} strokeWidth={1.5} />

          {/* Fixed "home base" marker at 12 o'clock */}
          <polygon points={`${CENTER - 11},2 ${CENTER + 11},2 ${CENTER},16`} fill="#45525b" />

          {/* ----- Rotating layer: click targets + chord labels ----- */}
          <g className="cof-spin" style={{ transform: `rotate(${rotation}deg)` }}>
            {POSITIONS.map((i) => {
              const base = i * SLICE;
              const [ox, oy] = polar(RING.outer.label, base);
              const [mx, my] = polar(RING.mid.label, base);
              const [ix, iy] = polar(RING.inner.label, base);
              const p = posOf(i);
              const outerLabel = MAJORS[i];
              const midLabel = MINORS[i];
              const innerLabel = DIMS[i];
              return (
                <g key={`lab-${i}`}>
                  {/* invisible, full-wedge click areas (transparent so zones show through) */}
                  <path
                    className="cof-hit"
                    d={wedgePath(RING.outer.r0, RING.outer.r1, i)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Set ${MAJORS[i]} major as the home key`}
                    onClick={() => rotateTo(i)}
                    onKeyDown={(e) => onKey(e, i)}
                  >
                    <title>{MAJORS[i]} major</title>
                  </path>
                  <path
                    className="cof-hit"
                    d={wedgePath(RING.mid.r0, RING.mid.r1, i)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Set ${MAJORS[i]} major (relative minor ${MINORS[i]}) as the home key`}
                    onClick={() => rotateTo(i)}
                    onKeyDown={(e) => onKey(e, i)}
                  >
                    <title>{MINORS[i]}</title>
                  </path>

                  {/* labels — pre-rotated so they stay tangential to the wheel */}
                  <text
                    className="cof-label"
                    x={ox}
                    y={oy}
                    transform={`rotate(${base} ${ox} ${oy})`}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={fitFont(27, 4, outerLabel)}
                    fontWeight={700}
                    fill={isActive('outer', p) ? COLORS.textDark : COLORS.textMuted}
                  >
                    {outerLabel}
                  </text>
                  <text
                    className="cof-label"
                    x={mx}
                    y={my}
                    transform={`rotate(${base} ${mx} ${my})`}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={fitFont(18.5, 4, midLabel)}
                    fontWeight={600}
                    fill={isActive('mid', p) ? COLORS.textDark : COLORS.textMuted}
                  >
                    {midLabel}
                  </text>
                  <text
                    className="cof-label"
                    x={ix}
                    y={iy}
                    transform={`rotate(${base} ${ix} ${iy})`}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={fitFont(12, 5, innerLabel)}
                    fontWeight={600}
                    fill={isActive('inner', p) ? COLORS.textDark : COLORS.textMuted}
                  >
                    {innerLabel}
                  </text>
                </g>
              );
            })}
          </g>

          {/* ----- Extension options (static; pinned to the function slots) ----- */}
          {/* Invisible arc baselines so the small labels curve with the ring. */}
          <defs>
            {ANNOTATIONS.map((a) => (
              <path
                key={`arc-${a.ring}-${a.pos}`}
                id={`cof-arc-${a.ring}-${a.pos}`}
                d={arcPath(RING[a.ring].ext, a.pos * SLICE, 30)}
                fill="none"
              />
            ))}
          </defs>
          <g className="cof-ext" style={{ opacity: showExtended ? 1 : 0 }} aria-hidden="true">
            {ANNOTATIONS.map((a) => {
              const base = 10;
              const comfortable = a.ring === 'outer' ? 25 : a.ring === 'mid' ? 14 : 10;
              return (
                <text
                  key={`ext-${a.ring}-${a.pos}`}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={fitFont(base, comfortable, a.text)}
                  fontWeight={600}
                  fill={COLORS.textDark}
                >
                  <textPath href={`#cof-arc-${a.ring}-${a.pos}`} startOffset="50%">
                    {a.text}
                  </textPath>
                </text>
              );
            })}
          </g>

          {/* ----- Static center hub ----- */}
          <circle cx={CENTER} cy={CENTER} r={RING.inner.r0} fill="#fbfcfd" stroke="#e6e9ec" strokeWidth={1.5} />
          <text x={CENTER} y={270} textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={700} fill="#9aa3ab" style={{ letterSpacing: '0.24em' }}>
            KEY
          </text>
          <text x={CENTER} y={303} textAnchor="middle" dominantBaseline="central" fontSize={40} fontWeight={800} fill="#2d3a44">
            {MAJORS[rootIndex]}
          </text>
          <text x={CENTER} y={332} textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={700} fill="#7b858e" style={{ letterSpacing: '0.18em' }}>
            MAJOR
          </text>
        </svg>
      </div>

      {/* Diatonic readout — updates the moment the wheel re-maps */}
      <div className="cof-readout">
        <button
          type="button"
          role="switch"
          aria-checked={showExtended}
          className="cof-toggle"
          onClick={() => setShowExtended((v) => !v)}
        >
          <span className="cof-toggle-track" aria-hidden="true">
            <span className="cof-toggle-thumb" />
          </span>
          <span className="cof-toggle-label">Show Extended Chords</span>
        </button>
        <div className="cof-chips">
          {diatonic.map((d) => (
            <span className="cof-chip" key={d.roman} style={{ borderColor: d.color }}>
              <span className="cof-chip-roman" style={{ background: d.color }}>
                {d.roman}
              </span>
              {extendChip(d.roman, d.name, showExtended)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
