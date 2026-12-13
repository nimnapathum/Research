/**
 * Small animated pixel scenes, one per interest. Pure SVG with CSS keyframes (in index.css,
 * under "Interest art"), so they cost nothing to run and stop when motion is reduced.
 * Every scene is drawn on a 64 x 40 grid of square "pixels".
 */
export type ArtKind = 'security' | 'robotics' | 'space' | 'environment' | 'tooling' | 'art';

const PAPER = '#ece8e1';
const MUTED = '#8d9099';
const ACCENT = '#79c043';
const LINE = 'rgba(236,232,225,0.16)';

function Frame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <svg viewBox="0 0 64 40" className="ia block h-full w-full" shapeRendering="crispEdges" role="img" aria-label={label}>
      {children}
    </svg>
  );
}

/** A few fixed stars, shared by the night scenes. */
const STARS: [number, number][] = [
  [4, 5], [13, 30], [22, 3], [30, 34], [41, 6], [50, 31], [58, 12], [7, 20], [60, 36], [35, 18],
];

function Security() {
  return (
    <Frame label="A shield being scanned, then marked checked">
      {/* code lines behind */}
      {[6, 10, 14, 18, 22, 26, 30, 34].map((y, i) => (
        <rect key={y} x={6} y={y} width={[18, 12, 22, 9, 16, 20, 11, 15][i]} height={1} fill={LINE} />
      ))}
      {/* shield */}
      <path d="M32 6 h0 l11 4 v10 c0 7 -5 12 -11 14 c-6 -2 -11 -7 -11 -14 v-10 z" fill="none" stroke={PAPER} strokeWidth={1.4} shapeRendering="geometricPrecision" />
      <path className="ia-check" d="M27 20 l4 4 l7 -8" fill="none" stroke={ACCENT} strokeWidth={2} strokeLinecap="square" shapeRendering="geometricPrecision" />
      {/* scan line */}
      <rect className="ia-scan" x={18} y={6} width={28} height={1} fill={ACCENT} opacity={0.8} />
      <rect className="ia-scan" x={18} y={6} width={28} height={5} fill={ACCENT} opacity={0.12} />
      {/* found and fixed bug pixel */}
      <rect className="ia-bug" x={50} y={14} width={2} height={2} fill="#e0605a" />
    </Frame>
  );
}

function Robotics() {
  return (
    <Frame label="A small robot following the edge of a black line">
      <rect x={0} y={26} width={64} height={14} fill="rgba(236,232,225,0.06)" />
      <path d="M-2 31 C 12 24, 22 38, 34 31 S 56 25, 66 31" fill="none" stroke={PAPER} strokeWidth={3} shapeRendering="geometricPrecision" opacity={0.85} />
      <g className="ia-bot">
        {/* body */}
        <rect x={-5} y={-9} width={10} height={7} fill={MUTED} />
        <rect x={-4} y={-8} width={8} height={3} fill={PAPER} />
        <rect x={-2} y={-7} width={1} height={1} fill="#131417" />
        <rect x={1} y={-7} width={1} height={1} fill="#131417" />
        {/* wheels */}
        <rect x={-6} y={-3} width={3} height={3} fill="#131417" stroke={PAPER} strokeWidth={0.5} />
        <rect x={3} y={-3} width={3} height={3} fill="#131417" stroke={PAPER} strokeWidth={0.5} />
        {/* colour sensor reading the edge */}
        <rect x={5} y={-4} width={2} height={1} fill={MUTED} />
        <rect className="ia-blink" x={6} y={-3} width={1} height={1} fill={ACCENT} />
        <rect x={0} y={-12} width={1} height={3} fill={MUTED} />
        <rect className="ia-blink" x={0} y={-13} width={1} height={1} fill={ACCENT} />
      </g>
    </Frame>
  );
}

function Space() {
  return (
    <Frame label="A ringed planet with a moon in orbit under twinkling stars">
      {STARS.map(([x, y], i) => (
        <rect key={i} className="ia-twinkle" style={{ animationDelay: `${(i * 0.37) % 2.4}s` }} x={x} y={y} width={1} height={1} fill={PAPER} />
      ))}
      <g className="ia-orbit">
        <rect x={-1} y={-1} width={3} height={3} fill={PAPER} />
      </g>
      <circle cx={32} cy={20} r={8} fill={ACCENT} shapeRendering="geometricPrecision" />
      <circle cx={29} cy={17} r={3} fill="#9bd26a" shapeRendering="geometricPrecision" opacity={0.6} />
      <ellipse cx={32} cy={20} rx={15} ry={3.2} fill="none" stroke={PAPER} strokeWidth={1} transform="rotate(-12 32 20)" shapeRendering="geometricPrecision" opacity={0.8} />
      <g className="ia-meteor">
        <rect x={0} y={0} width={6} height={1} fill={PAPER} opacity={0.7} transform="rotate(25)" />
      </g>
    </Frame>
  );
}

function Environment() {
  return (
    <Frame label="A sapling growing under the sun">
      <circle className="ia-sun" cx={51} cy={9} r={4} fill="#f2c94c" shapeRendering="geometricPrecision" />
      <rect x={0} y={33} width={64} height={7} fill="#3b2f25" />
      {[4, 12, 20, 44, 52, 60].map((x) => (
        <rect key={x} x={x} y={32} width={1} height={1} fill={ACCENT} opacity={0.7} />
      ))}
      <g className="ia-grow" style={{ transformOrigin: '32px 33px' }}>
        <rect x={31} y={17} width={2} height={16} fill="#5b8f34" />
        <path d="M32 24 c-7 0 -10 -4 -10 -8 c5 0 10 2 10 8 z" fill={ACCENT} shapeRendering="geometricPrecision" />
        <path d="M32 20 c6 0 9 -4 9 -8 c-5 0 -9 2 -9 8 z" fill="#9bd26a" shapeRendering="geometricPrecision" />
      </g>
      {/* drifting leaf */}
      <rect className="ia-leaf" x={10} y={6} width={2} height={2} fill={ACCENT} />
    </Frame>
  );
}

function Tooling() {
  return (
    <Frame label="A terminal typing a command, with a blinking cursor">
      <rect x={8} y={5} width={48} height={30} fill="#0e0f12" stroke={LINE} strokeWidth={1} />
      <rect x={8} y={5} width={48} height={4} fill="rgba(236,232,225,0.08)" />
      {[11, 14, 17].map((x, i) => (
        <rect key={x} x={x} y={6.5} width={1.5} height={1.5} fill={['#e0605a', '#f2c94c', ACCENT][i]} />
      ))}
      <rect x={11} y={13} width={2} height={1} fill={ACCENT} />
      <rect className="ia-type" x={15} y={13} width={22} height={1} fill={PAPER} />
      <rect x={11} y={18} width={16} height={1} fill={MUTED} opacity={0.7} />
      <rect x={11} y={22} width={24} height={1} fill={MUTED} opacity={0.7} />
      <rect x={11} y={26} width={7} height={1} fill={ACCENT} />
      <rect x={20} y={26} width={10} height={1} fill={MUTED} opacity={0.7} />
      <rect x={11} y={30} width={2} height={1} fill={ACCENT} />
      <rect className="ia-blink" x={15} y={29} width={2} height={3} fill={PAPER} />
    </Frame>
  );
}

/** An easel: a landscape paints itself stroke by stroke while the brush follows, next to a palette. */
const HILL = 'M22 22 C 27 16, 31 20, 35 18 S 42 15, 44 19';
function Art() {
  return (
    <Frame label="A painting on an easel being painted stroke by stroke, with a palette beside it">
      {/* easel legs */}
      <path d="M26 30 L21 39 M38 30 L43 39 M32 30 L32 38" stroke="#8a6a4a" strokeWidth={1.4} shapeRendering="geometricPrecision" />
      {/* canvas */}
      <rect x={19} y={4} width={26} height={26} fill={PAPER} />
      <rect x={18} y={29} width={28} height={2} fill="#8a6a4a" />
      <clipPath id="ia-canvas">
        <rect x={20} y={5} width={24} height={24} />
      </clipPath>
      {/* the painting, laid down in order, kept inside the canvas */}
      <g clipPath="url(#ia-canvas)">
      <rect className="ia-paint ia-p1" x={20} y={5} width={24} height={13} fill="#5a8fd6" opacity={0.55} />
      <circle className="ia-paint ia-p2" cx={38} cy={10} r={3} fill="#f2c94c" shapeRendering="geometricPrecision" />
      <path className="ia-stroke ia-p3" d={HILL} fill="none" stroke={ACCENT} strokeWidth={3} strokeLinecap="round" shapeRendering="geometricPrecision" />
      <path className="ia-stroke ia-p4" d="M21 25 C 27 22, 33 27, 43 24" fill="none" stroke="#5b8f34" strokeWidth={3} strokeLinecap="round" shapeRendering="geometricPrecision" />
      </g>
      {/* brush following the hill stroke */}
      <g className="ia-brush">
        <rect x={0} y={-12} width={1.6} height={10} fill="#c9a16b" transform="rotate(25)" />
        <rect x={0} y={-3} width={1.6} height={3} fill={ACCENT} transform="rotate(25)" />
      </g>
      {/* palette */}
      <ellipse cx={54} cy={33} rx={8} ry={5} fill="#c9a16b" shapeRendering="geometricPrecision" />
      <circle cx={57} cy={34} r={1.4} fill="#0e0f12" shapeRendering="geometricPrecision" />
      {[[50, 31, '#e0605a'], [53, 30, '#f2c94c'], [56, 30.5, ACCENT], [51, 35, '#5a8fd6'], [59, 31.5, PAPER]].map(([x, y, c]) => (
        <rect key={String(c)} x={x as number} y={y as number} width={2} height={2} fill={c as string} />
      ))}
    </Frame>
  );
}

export function InterestArt({ kind }: { kind?: ArtKind }) {
  switch (kind) {
    case 'security':
      return <Security />;
    case 'robotics':
      return <Robotics />;
    case 'space':
      return <Space />;
    case 'environment':
      return <Environment />;
    case 'tooling':
      return <Tooling />;
    case 'art':
      return <Art />;
    default:
      return null;
  }
}
