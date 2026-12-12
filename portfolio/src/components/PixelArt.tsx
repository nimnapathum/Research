import { memo, useMemo } from 'react';
import type { ArtKind } from '../content';
import { imageSrcSet, imageUrl } from '../media';

/**
 * Procedural key art: a dithered pixel scene drawn as SVG rects (runs merged per row).
 * Used whenever a project or the hero has no image set in its JSON.
 */

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/** Ordered dithering between these tones; '' is the ink ground. */
const LEVELS = ['', '#1d1f23', '#2c2f35', '#4a4d55', 'var(--paper)'];

function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

type Field = (x: number, y: number) => number; // 0 = dark, 1 = bright, -1 = accent

function makeField(kind: ArtKind, W: number, H: number, seed: string): Field {
  const r = rng(seed);
  const p = Array.from({ length: 6 }, () => r() * Math.PI * 2);
  switch (kind) {
    case 'ridge': {
      const ridge = (x: number, k: number) =>
        H * (0.45 + k * 0.12) +
        Math.sin(x / (W / 5) + p[0] + k) * H * 0.08 +
        Math.sin(x / (W / 13) + p[1] * k) * H * 0.04 +
        Math.sin(x / 3.1 + p[2]) * 0.8;
      const sunX = W * (0.62 + r() * 0.15);
      const sunY = H * 0.27;
      return (x, y) => {
        if (Math.hypot(x - sunX, (y - sunY) * 1.1) < H * 0.065) return -1;
        for (let k = 2; k >= 0; k--) {
          const top = ridge(x, k);
          if (y > top) {
            const base = [0.52, 0.34, 0.16][k];
            if (y - top < 1) return base + 0.22;
            return Math.max(0.02, base - ((y - top) / H) * 0.35);
          }
        }
        if ((x * 31 + y * 17) % 211 === 0 && y < H * 0.4) return 0.9;
        return 0.02 + Math.max(0, (y - H * 0.18) / (H * 0.4)) * 0.22;
      };
    }
    case 'grid': {
      const cols = Array.from({ length: Math.ceil(W / 6) }, () => H * (0.3 + r() * 0.55));
      return (x, y) => {
        const c = Math.floor(x / 6);
        const top = cols[c];
        if (y < top) return 0.06 + (y / H) * 0.12;
        const lit = (Math.floor(y / 3) * 7 + c * 13) % 11 === 0 && x % 6 > 1 && x % 6 < 5 && y % 3 === 1;
        if (lit) return c % 5 === 0 ? -1 : 0.95;
        return x % 6 === 0 ? 0.04 : 0.28;
      };
    }
    case 'waves':
      return (x, y) => {
        const v = Math.sin(x / 7 + p[0] + Math.sin(y / 9 + p[1]) * 2) * 0.5 + 0.5;
        const band = Math.sin(y / 2.2 + v * 4 + p[2]);
        if (band > 0.96 && (x + y) % 9 === 0) return -1;
        return (band * 0.5 + 0.5) * (0.15 + (y / H) * 0.6);
      };
    case 'orbit': {
      const cx = W * 0.5;
      const cy = H * 0.52;
      return (x, y) => {
        const dx = x - cx;
        const dy = (y - cy) * 1.6;
        const d = Math.hypot(dx, dy);
        if (d < H * 0.16) return 0.75 - (dx + dy) / (H * 0.6);
        const ring = Math.abs(d - H * 0.38) < 0.9 || Math.abs(d - H * 0.6) < 0.9;
        const ang = Math.atan2(dy, dx);
        if (ring) return Math.abs(Math.sin(ang * 3 + p[0])) > 0.985 ? -1 : 0.55;
        return 0.05 + ((x * 7 + y * 13) % 97 === 0 ? 0.9 : 0);
      };
    }
  }
}

function PixelArtImpl({ kind, seed, cols = 120, rows = 68 }: { kind: ArtKind; seed: string; cols?: number; rows?: number }) {
  const rects = useMemo(() => {
    const field = makeField(kind, cols, rows, seed);
    const out: { x: number; y: number; w: number; c: string }[] = [];
    for (let y = 0; y < rows; y++) {
      let runStart = 0;
      let runColor = '';
      for (let x = 0; x <= cols; x++) {
        let color = '';
        if (x < cols) {
          const v = field(x, y);
          if (v < 0) color = 'var(--accent)';
          else {
            const q = Math.min(0.999, Math.max(0, v)) * (LEVELS.length - 1);
            const base = Math.floor(q);
            const t = (BAYER[y % 4][x % 4] + 0.5) / 16;
            color = LEVELS[q - base > t ? base + 1 : base];
          }
        }
        if (color !== runColor) {
          if (runColor) out.push({ x: runStart, y, w: x - runStart, c: runColor });
          runStart = x;
          runColor = color;
        }
      }
    }
    return out;
  }, [kind, seed, cols, rows]);

  return (
    <svg
      viewBox={`0 0 ${cols} ${rows}`}
      preserveAspectRatio="xMidYMid slice"
      shapeRendering="crispEdges"
      className="block h-full w-full"
      style={{ background: 'var(--ink)' }}
      aria-hidden="true"
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.c} />
      ))}
    </svg>
  );
}

export const PixelArt = memo(PixelArtImpl);

/**
 * Shows the JSON image (a URL, a site path or a Cloudinary public ID) when it resolves,
 * procedural art otherwise. `sizes` should describe the rendered width for the srcset.
 */
export function KeyArt({
  image,
  kind,
  seed,
  alt,
  cols,
  rows,
  sizes = '100vw',
  eager = false,
}: {
  image?: string;
  kind: ArtKind;
  seed: string;
  alt: string;
  cols?: number;
  rows?: number;
  sizes?: string;
  eager?: boolean;
}) {
  const src = imageUrl(image, 1600);
  if (src)
    return (
      <img
        src={src}
        srcSet={imageSrcSet(image)}
        sizes={sizes}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className="block h-full w-full object-cover"
      />
    );
  return <PixelArt kind={kind} seed={seed} cols={cols} rows={rows} />;
}
