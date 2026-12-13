import type { Mood } from './bus';

/**
 * Mini Nimna as a side-view tactical mini character: big chibi head in profile, jetpack,
 * toy blaster. Drawn facing right with the feet at (0, 0); the engine flips him with `facing`.
 * React renders the parts once per mood; the animation loop moves them through `applyFrame`.
 */
export const VB = { x: -30, y: -84, w: 60, h: 88 } as const;
export const SHOULDER = { x: 1, y: -33 };
export const MUZZLE = { x: 28, y: -2.2 }; // in the front arm's own coordinates
export const NOZZLE = { x: -10.2, y: -18 };
export const HEAD_TOP = -75;

/** What he wears. `astronaut` is the spacesuit he puts on for the Stellarion project. */
export type Outfit = 'casual' | 'astronaut';

/** Spacesuit colours, laid over the casual palette when he suits up. */
export const ASTRONAUT_PALETTE: Partial<Palette> = {
  shirt: '#eef0f6',
  shirtShade: '#c2c8d8',
  trousers: '#e7eaf2',
  trousersShade: '#bcc3d3',
  shoes: '#9aa2b6',
  sole: '#5d6478',
  belt: '#5d6478',
  watch: '#a78bfa',
  accent: '#a78bfa',
};

export type Palette = {
  outline: string;
  skin: string;
  skinShade: string;
  hair: string;
  hairShine: string;
  beard: string;
  eyes: string;
  shirt: string;
  shirtShade: string;
  trousers: string;
  trousersShade: string;
  shoes: string;
  sole: string;
  watch: string;
  belt: string;
  blush: string;
  accent: string;
  gear: string;
  gearDark: string;
};

export const DEFAULT_PALETTE: Palette = {
  outline: '#1b1411',
  skin: '#b97d55',
  skinShade: '#93603e',
  hair: '#15100d',
  hairShine: '#43342c',
  beard: '#241a15',
  eyes: '#3a2318',
  shirt: '#f4f3ef',
  shirtShade: '#cfcac2',
  trousers: '#d6c09b',
  trousersShade: '#b39a74',
  shoes: '#f7f6f3',
  sole: '#c9c5be',
  watch: '#1c1c1f',
  belt: '#3a2f29',
  blush: '#d9735f',
  accent: '#79c043',
  gear: '#3d424b',
  gearDark: '#25282d',
};

type RigPart = 'root' | 'head' | 'armF' | 'armB' | 'legF' | 'legB' | 'eye' | 'iris' | 'marks';
export type Rig = Partial<Record<RigPart, SVGGElement | null>>;

export type Frame = {
  facing: 1 | -1;
  aim: number; // radians in his own frame: 0 straight ahead, positive is down
  headTilt: number; // radians
  legF: number; // degrees
  legB: number;
  tilt: number; // whole body, degrees, screen space
  bob: number; // units
  squash: number;
  blink: number;
  recoil: number; // radians kicked up
};

/* ---------- Faces per mood ---------- */
type Face = { eye: 'open' | 'happy' | 'sleepy'; open: number; brow: [number, number]; mouth: keyof typeof MOUTHS; mark?: 'zzz' | '?' | '!' | 'anger'; blush?: boolean; lowered?: boolean };

export const FACES: Record<Mood, Face> = {
  idle: { eye: 'open', open: 1, brow: [0, 0], mouth: 'neutral' },
  confident: { eye: 'open', open: 0.85, brow: [0.4, 9], mouth: 'smile' },
  happy: { eye: 'happy', open: 1, brow: [-0.8, -6], mouth: 'laugh', blush: true },
  excited: { eye: 'open', open: 1.15, brow: [-1, -8], mouth: 'laugh', blush: true },
  focused: { eye: 'open', open: 0.72, brow: [0.5, 13], mouth: 'flat' },
  thinking: { eye: 'open', open: 1, brow: [-1.1, -10], mouth: 'hmm', lowered: true },
  sleepy: { eye: 'sleepy', open: 1, brow: [0.6, -4], mouth: 'o', mark: 'zzz', lowered: true },
  surprised: { eye: 'open', open: 1.3, brow: [-1.7, -8], mouth: 'O', mark: '!' },
  confused: { eye: 'open', open: 1.1, brow: [-1.3, -15], mouth: 'wavy', mark: '?', lowered: true },
  angry: { eye: 'open', open: 0.8, brow: [0.6, 22], mouth: 'grit', mark: 'anger' },
};

const LIP = '#4a2219';
const DARK = '#5e211b';
const MOUTHS = {
  neutral: <path d="M-1.8 0 Q0 0.4 1.6 -0.2" stroke={LIP} strokeWidth={1} fill="none" strokeLinecap="round" />,
  smile: <path d="M-2 -0.6 Q-0.2 1.6 1.8 -0.9" stroke={LIP} strokeWidth={1.1} fill="none" strokeLinecap="round" />,
  flat: <path d="M-1.6 0 H1.4" stroke={LIP} strokeWidth={1} strokeLinecap="round" />,
  hmm: <path d="M-1.6 0.3 Q0 -0.4 1.4 -0.7" stroke={LIP} strokeWidth={1} fill="none" strokeLinecap="round" />,
  wavy: <path d="M-2 0 Q-1 -0.8 0 0 Q1 0.8 2 0" stroke={LIP} strokeWidth={0.9} fill="none" strokeLinecap="round" />,
  o: <ellipse rx={0.8} ry={1} fill={DARK} />,
  O: <ellipse rx={1.2} ry={1.7} fill={DARK} />,
  laugh: (
    <g>
      <path d="M-2.2 -0.8 Q0 -1 2.2 -1.2 Q2 2.6 0 2.8 Q-2 2.4 -2.2 -0.8 Z" fill={DARK} />
      <path d="M-1.8 -0.8 H1.9 V0.2 H-1.8 Z" fill="#fff" />
    </g>
  ),
  grit: (
    <g>
      <rect x={-2} y={-0.9} width={4} height={1.8} rx={0.4} fill="#fff" stroke={LIP} strokeWidth={0.6} />
      <path d="M-2 0 H2 M-0.6 -0.9 V0.9 M0.8 -0.9 V0.9" stroke={LIP} strokeWidth={0.4} />
    </g>
  ),
};

/* ---------- Applying a frame ---------- */
const n = (v: number) => v.toFixed(2);
const DEG = 180 / Math.PI;
function T(el: SVGGElement | null | undefined, v: string) {
  if (el) el.setAttribute('transform', v);
}

export function applyFrame(r: Rig, f: Frame) {
  const sy = 1 / f.squash;
  T(r.root, `translate(0 ${n(f.bob)}) rotate(${n(f.tilt)} 0 -20) scale(${(f.facing * f.squash).toFixed(3)} ${sy.toFixed(3)})`);
  T(r.head, `rotate(${n(f.headTilt * DEG)} 0 -37)`);
  T(r.armF, `translate(${SHOULDER.x} ${SHOULDER.y}) rotate(${n((f.aim - f.recoil) * DEG)})`);
  T(r.armB, `translate(-1.6 -33.6) rotate(${n(f.aim * DEG + 5)})`);
  T(r.legF, `translate(2 -18) rotate(${n(f.legF)})`);
  T(r.legB, `translate(-2 -18) rotate(${n(f.legB)})`);
  T(r.eye, `scale(1 ${Math.max(0.1, f.blink).toFixed(3)})`);
  T(r.iris, `translate(0.3 ${n(Math.max(-0.7, Math.min(0.7, Math.sin(f.aim) * 0.9)))})`);
  T(r.marks, `translate(${n(f.facing * 9)} ${HEAD_TOP - 3})`);
}

/* ---------- Drawing ---------- */
const GLOVE = '#f6f7fb';
const GLOVE_SHADE = '#c9cedc';

/** Glass bubble helmet with a metal neck ring, a visor glare and an antenna. Drawn over the head, so it turns with it. */
function Helmet({ c }: { c: Palette }) {
  return (
    <g className="buddy-helmet">
      <path d="M-9.6 -37.4 Q2 -33.4 13.6 -37.6 L13 -33.6 Q2 -29.6 -9 -33.4 Z" fill={c.shirtShade} stroke={c.outline} strokeWidth={1.3} strokeLinejoin="round" />
      <circle cx={2} cy={-56} r={22.4} fill="rgba(196,214,255,0.1)" stroke={c.outline} strokeWidth={1.5} />
      <circle cx={2} cy={-56} r={20.8} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={0.8} />
      <path d="M-12.6 -66 Q-8 -74.6 2 -76" stroke="#fff" strokeWidth={2.2} fill="none" strokeLinecap="round" opacity={0.85} />
      <path d="M-15.4 -58.6 Q-15.6 -61.6 -14.4 -63.4" stroke="#fff" strokeWidth={1.4} fill="none" strokeLinecap="round" opacity={0.7} />
      <path d="M17 -44 Q20.6 -48 21.4 -53" stroke="rgba(255,255,255,0.45)" strokeWidth={1.2} fill="none" strokeLinecap="round" />
      <path d="M-9 -72.6 L-12.4 -80.6" stroke={c.outline} strokeWidth={1.2} strokeLinecap="round" />
      <circle cx={-12.6} cy={-81} r={1.8} fill={c.accent} stroke={c.outline} strokeWidth={0.8} className="buddy-blink" />
    </g>
  );
}

const HEAD = 'M-10.5 -51 Q-10.5 -64.5 1.5 -64.5 Q13 -64.5 13.6 -53 Q14 -48.5 12.8 -45 Q11.2 -39.6 6.4 -38 Q1.6 -36.8 -2.6 -37.8 Q-9.6 -40.4 -10.5 -51 Z';
// Thick, messy, wavy hair: volume on top and at the back, tufts sticking out, forehead clear
const HAIR =
  'M-12.6 -46 Q-15.8 -54 -12.4 -60.6 Q-16.6 -63 -15.8 -67.4 Q-12.6 -66 -11 -66.8 Q-11.6 -72.6 -5.2 -73 Q-2.6 -76.6 2.6 -74.4 Q6.8 -77.4 10.8 -73.2 Q16.8 -73.4 17.4 -67.4 Q20.6 -66.6 21 -62.6 Q18.4 -63.2 16.6 -62.6 Q17.2 -59 15 -57 Q12.6 -59.6 9.4 -59 Q7.2 -61.6 3.8 -59.6 Q0.6 -61.4 -1.6 -58.4 Q-4.4 -57.6 -5 -54.6 Q-5.4 -51 -6.2 -46.6 Q-9.4 -44.4 -12.6 -46 Z';
const BEARD = 'M-3.4 -44.4 Q-2 -39.6 2.4 -38.2 Q6.6 -37 10.8 -39.4 Q13.2 -41.4 13.4 -44.6 L11.8 -44.4 Q10 -42.8 7.4 -43.2 Q4 -43.8 1.6 -46.4 Q0 -47.8 -1.2 -48 Z';
const TORSO = 'M-7 -34.5 Q-7 -37.5 -3.5 -37.5 H3.5 Q7 -37.5 7 -34.5 V-19.5 Q7 -17 4.5 -17 H-4.5 Q-7 -17 -7 -19.5 Z';
const EYE = 'M-2.8 0.4 Q-0.6 -2.6 2.8 -1.2 Q2 1.4 -0.2 1.8 Q-2.2 1.6 -2.8 0.4 Z';

export function Militia({ mood, c, rig, uid, outfit = 'casual' }: { mood: Mood; c: Palette; rig: Rig; uid: string; outfit?: Outfit }) {
  const F = FACES[mood];
  const astro = outfit === 'astronaut';
  const arm = astro ? c.shirt : c.skin; // bare forearm, or a suit sleeve
  const armShade = astro ? c.shirtShade : c.skinShade;
  const hand = astro ? GLOVE : c.skin;
  const handShade = astro ? GLOVE_SHADE : c.skinShade;
  const set = (k: RigPart) => (el: SVGGElement | null) => {
    rig[k] = el;
  };
  const O = { stroke: c.outline, strokeWidth: 1.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

  const leg = (front: boolean) => (
    <g ref={set(front ? 'legF' : 'legB')}>
      <path d="M-3.4 -1.5 H3.4 V11.5 H-3.4 Z" fill={front ? c.trousers : c.trousersShade} {...O} />
      <path d="M-2.8 3 h3.2 v4 h-3.2 z" fill={c.trousersShade} stroke={c.outline} strokeWidth={0.8} />
      <path d="M-3.8 10.5 H4.4 Q7.6 10.5 7.6 14.4 Q7.6 18 5.4 18 H-3.8 Q-5 18 -5 16.8 V11.7 Q-5 10.5 -3.8 10.5 Z" fill={front ? c.shoes : c.sole} {...O} />
      <path d="M-4.4 16.2 H7" stroke={c.sole} strokeWidth={1.1} />
      {astro && <path d="M-3.6 9 H3.6" stroke={c.accent} strokeWidth={1.2} strokeLinecap="round" />}
    </g>
  );

  let eye;
  if (F.eye === 'happy') eye = <path d="M-2.8 0.6 Q0 -2.4 2.8 0" stroke={c.outline} strokeWidth={1.3} fill="none" strokeLinecap="round" />;
  else if (F.eye === 'sleepy') eye = <path d="M-2.8 0 Q0 1.4 2.8 -0.2" stroke={c.outline} strokeWidth={1.3} fill="none" strokeLinecap="round" />;
  else
    eye = (
      <g ref={set('eye')}>
        <path d={EYE} fill="#f3ede6" />
        <g clipPath={`url(#${uid}-eye)`}>
          <g ref={set('iris')}>
            <circle cx={0.8} cy={-0.3} r={1.6} fill={c.eyes} />
            <circle cx={0.9} cy={-0.3} r={0.85} fill="#0d0907" />
            <circle cx={1.4} cy={-0.9} r={0.45} fill="#fff" />
          </g>
        </g>
        <path d="M-3 0.3 Q-0.6 -3.1 3.1 -1.3" stroke={c.outline} strokeWidth={1.2} fill="none" strokeLinecap="round" />
        <path d="M-2.2 -2.6 Q0.4 -4 2.6 -2.9" stroke={c.skinShade} strokeWidth={0.6} fill="none" strokeLinecap="round" />
      </g>
    );

  return (
    <svg viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`} width="100%" height="100%" style={{ overflow: 'visible', pointerEvents: 'none' }} aria-hidden="true">
      <defs>
        <clipPath id={`${uid}-eye`}>
          <path d={EYE} />
        </clipPath>
        <clipPath id={`${uid}-head`}>
          <path d={HEAD} />
        </clipPath>
        <clipPath id={`${uid}-torso`}>
          <path d={TORSO} />
        </clipPath>
        <linearGradient id={`${uid}-beard`} x1="0" y1="-49" x2="0" y2="-41" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={c.beard} stopOpacity={0.35} />
          <stop offset="1" stopColor={c.beard} stopOpacity={1} />
        </linearGradient>
      </defs>

      <g ref={set('root')} style={{ pointerEvents: 'visiblePainted', cursor: 'grab' }}>
        {astro ? (
          <g>
            {/* Life support pack: a tall suit backpack with an oxygen tank and a status light */}
            <path d="M-16.6 -39 Q-16.6 -42 -13.6 -42 H-6.6 V-19.6 H-13.6 Q-16.6 -19.6 -16.6 -22.6 Z" fill={c.shirt} {...O} />
            <path d="M-15 -38.4 V-23.4" stroke={c.shirtShade} strokeWidth={2.4} strokeLinecap="round" />
            <path d="M-12.2 -37.6 V-30" stroke={c.accent} strokeWidth={1.4} strokeLinecap="round" />
            <circle cx={-12.2} cy={-26.4} r={1.3} fill="#e8c547" className="buddy-blink" />
            <path d="M-13.4 -19.6 H-7.8 L-8.8 -16.4 H-12.4 Z" fill={c.gearDark} {...O} />
          </g>
        ) : (
          <g>
            {/* Jetpack on his back */}
            <path d="M-14.4 -35 Q-14.4 -37.4 -12 -37.4 H-6.6 V-21 H-12 Q-14.4 -21 -14.4 -23.4 Z" fill={c.gear} {...O} />
            <path d="M-12.6 -33.4 V-25" stroke={c.accent} strokeWidth={1.4} strokeLinecap="round" />
            <path d="M-13 -21 H-7.4 L-8.4 -17.6 H-12 Z" fill={c.gearDark} {...O} />
          </g>
        )}

        {/* Back arm, supporting the blaster */}
        <g ref={set('armB')}>
          <path d="M3.8 -1.6 H15 V1.6 H3.8 Z" fill={armShade} {...O} />
          <rect x={11.4} y={-1.9} width={2.4} height={3.8} rx={0.6} fill={c.watch} />
          <circle cx={16} cy={-0.6} r={astro ? 2.6 : 2.3} fill={handShade} {...O} />
          <path d="M-3 -3 H1.8 Q4.2 -3 4.2 0 Q4.2 3 1.8 3 H-3 Q-4.4 3 -4.4 0 Q-4.4 -3 -3 -3 Z" fill={c.shirtShade} {...O} />
        </g>

        {leg(false)}

        {/* Torso: polo with a collar, belt, jetpack strap */}
        <rect x={-2.8} y={-40} width={5.6} height={4.4} fill={c.skinShade} {...O} />
        <path d={TORSO} fill={c.shirt} />
        <g clipPath={`url(#${uid}-torso)`}>
          <rect x={-7.5} y={-38} width={5} height={22} fill={c.shirtShade} />
        </g>
        <rect x={-7} y={-20.4} width={14} height={2.6} fill={c.belt} />
        <rect x={3.2} y={-20.2} width={2.4} height={2.2} rx={0.4} fill={c.sole} />
        <path d={TORSO} fill="none" {...O} />
        {astro ? (
          <g>
            {/* Chest control panel */}
            <rect x={-0.6} y={-33} width={6.4} height={6.4} rx={1} fill={c.shirtShade} stroke={c.outline} strokeWidth={0.9} />
            <circle cx={1.2} cy={-31.2} r={0.8} fill="#e5484d" />
            <circle cx={3.8} cy={-31.2} r={0.8} fill={c.accent} />
            <path d="M0.6 -28.4 H4.8" stroke={c.outline} strokeWidth={0.6} />
            <path d="M-6.8 -33 Q-3.6 -30 -2.6 -24" stroke={c.shirtShade} strokeWidth={1.2} fill="none" />
          </g>
        ) : (
          <g>
            <path d="M1 -37.6 L6.4 -37 L3.6 -33.2 Z" fill={c.shirt} {...O} strokeWidth={1.1} />
            <path d="M3.6 -33.4 V-28" stroke={c.outline} strokeWidth={0.7} />
            <path d="M-6.6 -36 Q-1.6 -32 0.4 -21" stroke={c.gearDark} strokeWidth={1.8} fill="none" strokeLinecap="round" />
          </g>
        )}

        {leg(true)}

        {/* Front arm with the toy blaster */}
        <g ref={set('armF')}>
          <path d="M3.8 -1.8 H10 V1.8 H3.8 Z" fill={arm} {...O} />
          <path d="M7.5 -4.4 H20.5 Q22.6 -4.4 22.6 -2.4 V0.6 H14.4 L13.4 4.6 H9.6 L10.2 0.6 H7.5 Z" fill={c.gear} {...O} />
          <path d="M22.4 -3.6 H28 V-0.8 H22.4 Z" fill={c.gearDark} {...O} />
          <path d="M10 -2.6 H19.6" stroke={c.accent} strokeWidth={1.3} strokeLinecap="round" />
          <path d="M16 -4.4 V-5.8 H18.6 V-4.4" fill={c.gearDark} {...O} strokeWidth={1} />
          <circle cx={10.6} cy={1.2} r={astro ? 2.8 : 2.5} fill={hand} {...O} />
          <path d="M-3.2 -3.2 H2 Q4.6 -3.2 4.6 0 Q4.6 3.2 2 3.2 H-3.2 Q-4.8 3.2 -4.8 0 Q-4.8 -3.2 -3.2 -3.2 Z" fill={c.shirt} {...O} />
        </g>

        {/* Head in profile */}
        <g ref={set('head')}>
          <path d={HEAD} fill={c.skin} />
          <g clipPath={`url(#${uid}-head)`}>
            <ellipse cx={-7} cy={-48} rx={6} ry={11} fill={c.skinShade} opacity={0.5} />
          </g>
          <path d={BEARD} fill={`url(#${uid}-beard)`} />
          <path d={HEAD} fill="none" {...O} />
          <path d="M13.2 -53.2 Q16.6 -50.4 14.6 -48.2 Q13.8 -47.6 12.9 -48" fill={c.skin} {...O} strokeWidth={1.2} />
          <ellipse cx={-2.6} cy={-49.5} rx={2.7} ry={3.7} fill={c.skin} {...O} strokeWidth={1.2} />
          <path d="M-2.2 -51.4 Q-3.6 -49.6 -2.2 -47.8" stroke={c.skinShade} strokeWidth={0.8} fill="none" />
          <path d="M-4.8 -50.6 L-3.2 -50.6 L-1.2 -45 L-3.4 -44.2 Z" fill={c.hair} opacity={0.9} />
          <path d="M8.2 -46.8 Q11.2 -48.4 13.9 -46.9 Q13.5 -45.3 12.5 -45 Q10.4 -45.8 8.2 -45.6 Z" fill={c.beard} />
          {F.blush && <ellipse cx={7} cy={-47.5} rx={2} ry={1} fill={c.blush} opacity={0.6} />}
          <g transform={`translate(7.4 -51.2) scale(1.9 ${(1.9 * F.open).toFixed(3)})`}>{eye}</g>
          <g transform={`translate(7.6 ${-56.6 + F.brow[0]}) rotate(${F.brow[1]}) scale(1.3)`}>
            <path d="M-3.6 0.8 Q-0.2 -1.3 3.8 -0.4 L3.8 1.2 Q0 0.4 -3.6 2.2 Z" fill={c.hair} stroke={c.outline} strokeWidth={0.5} strokeLinejoin="round" />
          </g>
          <g transform="translate(11.2 -44.4)">{MOUTHS[F.mouth]}</g>
          <path d={HAIR} fill={c.hair} {...O} />
          <g stroke={c.hairShine} strokeWidth={1.1} fill="none" strokeLinecap="round">
            <path d="M-6 -68 Q-1 -72 4 -70" />
            <path d="M6 -67 Q11 -70 15 -66" />
            <path d="M-11 -58 Q-10 -63 -6 -64" />
          </g>
          {astro && <Helmet c={c} />}
        </g>

      </g>

      {/* Marks stay readable whichever way he faces */}
      <g ref={set('marks')}>
        {F.mark === 'zzz' && (
          <g className="buddy-zzz" style={{ fill: 'var(--paper)', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
            <text x={0} y={2} fontSize={5}>z</text>
            <text x={3.5} y={-3} fontSize={6.5}>z</text>
            <text x={7.5} y={-9} fontSize={8}>Z</text>
          </g>
        )}
        {F.mark === '?' && (
          <text x={0} y={0} fontSize={12} style={{ fill: c.accent, fontFamily: 'var(--font-display)', fontWeight: 900 }}>
            ?
          </text>
        )}
        {F.mark === '!' && (
          <text x={0} y={0} fontSize={12} style={{ fill: '#e8c547', fontFamily: 'var(--font-display)', fontWeight: 900 }}>
            !
          </text>
        )}
        {F.mark === 'anger' && (
          <g stroke="#e5484d" strokeWidth={1.3} fill="none" strokeLinecap="round">
            <path d="M-3 -1 Q-1 -1 -1 -3 M3 -1 Q1 -1 1 -3 M-3 1 Q-1 1 -1 3 M3 1 Q1 1 1 3" />
          </g>
        )}
      </g>
    </svg>
  );
}
