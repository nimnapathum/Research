import clsx from 'clsx';

const FRAME_A = [
  '................',
  '.....BBBBBB.....',
  '....BBBBBBBB....',
  '....BBKBBKBB....',
  '....BBBBBBBB....',
  '.....BBBBBB.....',
  '......GGGG......',
  '....GGGGGGGG....',
  '...B.GGGGGG.B...',
  '.....GGGGGG.....',
  '.....GGGGGG.....',
  '.....BB..BB.....',
  '....BB....BB....',
  '...BB......BB...',
  '...BB......BB...',
  '................',
];

const FRAME_B = [
  ...FRAME_A.slice(0, 8),
  '....BGGGGGGB....',
  '.....GGGGGG.....',
  '.....GGGGGG.....',
  '......BBBB......',
  '......B..B......',
  '......B..B......',
  '.....BB..BB.....',
  '................',
];

const COLORS: Record<string, string> = { B: 'var(--paper)', G: 'var(--accent)', K: 'var(--ink)' };
const PX = 3;
const SIZE = 16 * PX;

function Frame({ rows }: { rows: string[] }) {
  return (
    <div style={{ position: 'relative', width: SIZE, height: SIZE, flex: 'none' }}>
      {rows.flatMap((row, y) =>
        [...row].map((c, x) =>
          c === '.' ? null : (
            <div
              key={`${x}-${y}`}
              style={{ position: 'absolute', left: x * PX, top: y * PX, width: PX, height: PX, background: COLORS[c] }}
            />
          ),
        ),
      )}
    </div>
  );
}

/** The 16x16 sprite. `walking` animates the two frame cycle in steps. */
export function Sprite({ walking = true }: { walking?: boolean }) {
  return (
    <div style={{ width: SIZE, height: SIZE, overflow: 'hidden' }} aria-hidden="true">
      <div className={clsx(walking && 'walker-frames')} style={{ display: 'flex', width: SIZE * 2 }}>
        <Frame rows={FRAME_A} />
        <Frame rows={FRAME_B} />
      </div>
    </div>
  );
}

/** A hairline the size of the viewport with the walker crossing it every 40 seconds. */
export function PixelLine() {
  return (
    <div className="relative overflow-hidden" style={{ height: SIZE + 1 }}>
      <div className="walker-track absolute left-0" style={{ bottom: 1 }}>
        <Sprite />
      </div>
      <div className="absolute inset-x-0 bottom-0 hairline" />
    </div>
  );
}

/** The footer line, with the walker resting at its right end. */
export function RestingLine() {
  return (
    <div className="relative" style={{ height: SIZE + 1 }}>
      <div className="absolute right-0" style={{ bottom: 1 }}>
        <Sprite walking={false} />
      </div>
      <div className="absolute inset-x-0 bottom-0 hairline" />
    </div>
  );
}
