import clsx from 'clsx';

/* Two 16x16 frames. B bone, G green, K ink, . empty. */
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
export const WALKER_PX = 3;
export const WALKER_SIZE = 16 * WALKER_PX;

function Frame({ rows, px }: { rows: string[]; px: number }) {
  return (
    <div style={{ position: 'relative', width: 16 * px, height: 16 * px, flex: 'none' }}>
      {rows.flatMap((row, y) =>
        [...row].map((c, x) =>
          c === '.' ? null : (
            <div key={`${x}-${y}`} style={{ position: 'absolute', left: x * px, top: y * px, width: px, height: px, background: COLORS[c] }} />
          ),
        ),
      )}
    </div>
  );
}

/** The 16x16 sprite. `walking` runs the two frame cycle in steps; `px` is the size of one pixel. */
export function Sprite({ walking = true, px = WALKER_PX, flip = false, className }: { walking?: boolean; px?: number; flip?: boolean; className?: string }) {
  const size = 16 * px;
  return (
    <div className={className} style={{ width: size, height: size, overflow: 'hidden', transform: flip ? 'scaleX(-1)' : undefined }} aria-hidden="true">
      <div className={clsx(walking && 'walker-frames')} style={{ display: 'flex', width: size * 2 }}>
        <Frame rows={FRAME_A} px={px} />
        <Frame rows={FRAME_B} px={px} />
      </div>
    </div>
  );
}

/** A hairline the width of the viewport with the walker crossing it every 40 seconds. */
export function PixelLine() {
  return (
    <div className="relative overflow-hidden" style={{ height: WALKER_SIZE + 1 }}>
      <div className="walker-track absolute left-0" style={{ bottom: 1 }}>
        <Sprite />
      </div>
      <div className="hairline absolute inset-x-0 bottom-0" />
    </div>
  );
}

/** The footer line, with the walker resting at its right end. */
export function RestingLine() {
  return (
    <div className="relative" style={{ height: WALKER_SIZE + 1 }}>
      <div className="absolute right-0" style={{ bottom: 1 }}>
        <Sprite walking={false} />
      </div>
      <div className="hairline absolute inset-x-0 bottom-0" />
    </div>
  );
}
