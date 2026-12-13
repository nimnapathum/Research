import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Footprints, Gamepad2, Volume2, VolumeX, X } from 'lucide-react';
import { useContent } from '../content';
import { buddy, readPrefs, writePrefs, type Mood } from './bus';
import { applyFrame, ASTRONAUT_PALETTE, DEFAULT_PALETTE, FACES, HEAD_TOP, Militia, MUZZLE, NOZZLE, SHOULDER, VB, type Frame, type Outfit, type Palette, type Rig } from './Militia';
import { play, setSoundEnabled, type Sfx } from './sound';

type RouteConf = { mood: Mood; lines: string[] };
export type CompanionConf = {
  name: string;
  colors?: Partial<Palette>;
  greeting: string;
  routes: Record<string, RouteConf>;
  events: Record<string, string[]>;
  tour: { path: string; line: string }[];
  /** Pages where he changes clothes, e.g. { "/work/stellarion": "astronaut" }. Everywhere else he is casual. */
  outfits?: Record<string, Outfit>;
};

const pick = <T,>(xs: T[] | undefined) => (xs && xs.length ? xs[Math.floor(Math.random() * xs.length)] : undefined);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const damp = (cur: number, to: number, k: number, dt: number) => cur + (to - cur) * (1 - Math.exp(-k * dt));
const MOOD_SFX: Partial<Record<Mood, Sfx>> = { happy: 'happy', excited: 'happy', surprised: 'surprised', sleepy: 'sleepy', confused: 'boop', angry: 'boop' };
const SLEEP_AFTER = 40_000;
const GRAVITY = 1700;
const JET = 3100;
const SUIT_SWAP = 380; // ms into the suit-up beam when the clothes change, hidden by the white flash
const SUIT_DONE = 1000;
const LOW_G = 0.42; // floaty, moon-like gravity while he wears the spacesuit
const NAV = 66; // keep his head below the site header
const PLATFORMS = 'main h1, main h2, main h3, main .display, main img, main [data-platform]';

function routeConf(conf: CompanionConf, path: string): RouteConf {
  if (conf.routes[path]) return conf.routes[path];
  const wild = Object.keys(conf.routes).find((k) => k.endsWith('/*') && path.startsWith(k.slice(0, -1)));
  return (wild && conf.routes[wild]) || conf.routes['*'] || { mood: 'idle', lines: [] };
}

/** The standing line of a page element: glyph tops sit a little below a text box's top. */
function platTop(el: Element, r: DOMRect) {
  return el.tagName === 'IMG' ? r.top : r.top + Math.min(r.height * 0.1, 12);
}

type Plan = { kind: 'idle' | 'run' | 'fly'; tx: number; el: Element | null; until: number };
type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; g: number };
type Bolt = { x: number; y: number; vx: number; vy: number; life: number };
type Sim = {
  x: number; // feet, viewport px
  y: number;
  vx: number;
  vy: number;
  ground: 'floor' | Element | null;
  mode: 'ai' | 'held' | 'play';
  facing: 1 | -1;
  thrust: boolean;
  fuel: number;
  health: number;
  plan: Plan;
  ignore: Element | null;
  ignoreUntil: number;
  phase: number;
  squash: number;
  squashV: number;
  recoil: number;
  hx: number;
  hy: number;
  nextBlink: number;
  blinkUntil: number;
  lastJet: number;
  lastStep: number;
  lastShot: number;
  hover: boolean;
};

function Buddy({ conf }: { conf: CompanionConf }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { pathname } = useLocation();
  const [outfit, setOutfit] = useState<Outfit>(() => conf.outfits?.[pathname] ?? 'casual');
  const outfitRef = useRef(outfit);
  const [suiting, setSuiting] = useState(0); // >0 while the beam plays; a new number restarts it
  const colors: Palette = { ...DEFAULT_PALETTE, ...conf.colors, ...(outfit === 'astronaut' ? ASTRONAUT_PALETTE : {}) };
  const reduce = !!useReducedMotion();
  const reduceRef = useRef(reduce);
  reduceRef.current = reduce;
  const navigate = useNavigate();
  const phone = useRef(window.matchMedia('(max-width: 767px)').matches).current;
  const S = phone ? 1 : 1.35; // px per unit
  const W = VB.w * S;
  const H = VB.h * S;
  const FEET = -VB.y * S;

  const [prefs, setPrefs] = useState(readPrefs);
  const [mood, setMoodState] = useState<Mood>('happy');
  const [line, setLine] = useState<string | null>(phone ? null : conf.greeting);
  const [tour, setTourState] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [hits, setHits] = useState(0);
  const tourRef = useRef<number | null>(null);
  const setTour = (n: number | null) => {
    tourRef.current = n;
    setTourState(n);
  };

  const wrap = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const hud = useRef<HTMLDivElement>(null);
  const hudHealth = useRef<HTMLSpanElement>(null);
  const hudFuel = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const rig = useRef<Rig>({});
  const pointer = useRef({ x: -1, y: -1, active: false });
  const keys = useRef({ left: false, right: false, up: false, down: false });
  const parts = useRef<Particle[]>([]);
  const bolts = useRef<Bolt[]>([]);
  const plats = useRef<{ els: Element[]; at: number }>({ els: [], at: 0 });
  const moodRef = useRef<Mood>('happy');
  const baseMood = useRef<Mood>('happy');
  const moodTimer = useRef(0);
  const lineTimer = useRef(0);
  const lastActive = useRef(Date.now());
  const lastHover = useRef(0);
  const hitCount = useRef(0);
  // The end-of-page line: armed a moment after each page change, at most once per page
  const bottomArmedAt = useRef(0);
  const bottomFired = useRef(false);
  const floorY = useCallback(() => window.innerHeight - (phone ? 50 : 58), [phone]);
  const sim = useRef<Sim>({
    x: window.innerWidth - 120,
    y: window.innerHeight - (phone ? 50 : 58),
    vx: 0,
    vy: 0,
    ground: 'floor',
    mode: 'ai',
    facing: -1,
    thrust: false,
    fuel: 1,
    health: 1,
    plan: { kind: 'idle', tx: 0, el: null, until: performance.now() + 4000 },
    ignore: null,
    ignoreUntil: 0,
    phase: 0,
    squash: 1,
    squashV: 0,
    recoil: 0,
    hx: 0,
    hy: 0,
    nextBlink: performance.now() + 2000,
    blinkUntil: 0,
    lastJet: 0,
    lastStep: 0,
    lastShot: 0,
    hover: false,
  });
  const frame = useRef<Frame>({ facing: -1, aim: 0.6, headTilt: 0, legF: 0, legB: 0, tilt: 0, bob: 0, squash: 1, blink: 1, recoil: 0 });

  /* ---------- Mood and speech ---------- */
  const setMood = useCallback((m: Mood, sound = true) => {
    moodRef.current = m;
    setMoodState(m);
    if (sound && MOOD_SFX[m]) play(MOOD_SFX[m]!);
  }, []);

  const flash = useCallback(
    (m: Mood, ms = 1800) => {
      setMood(m);
      window.clearTimeout(moodTimer.current);
      moodTimer.current = window.setTimeout(() => setMood(baseMood.current, false), ms);
    },
    [setMood],
  );

  const say = useCallback((text: string | undefined, ms = 5200) => {
    if (!text) return;
    setLine(text);
    play('talk');
    window.clearTimeout(lineTimer.current);
    lineTimer.current = window.setTimeout(() => setLine(null), ms);
  }, []);

  /* ---------- Particles ---------- */
  const emit = useCallback((p: Partial<Particle> & { x: number; y: number }, count = 1, spread = 60) => {
    for (let i = 0; i < count; i++) {
      parts.current.push({
        vx: (Math.random() - 0.5) * spread,
        vy: (Math.random() - 0.5) * spread,
        life: 0,
        max: 0.5,
        size: 3,
        color: '#ffd34d',
        g: 0,
        ...p,
        ...(count > 1 ? { vx: (p.vx ?? 0) + (Math.random() - 0.5) * spread, vy: (p.vy ?? 0) + (Math.random() - 0.5) * spread } : {}),
      } as Particle);
    }
    if (parts.current.length > 500) parts.current.splice(0, parts.current.length - 500);
  }, []);

  const burst = useCallback(
    (x: number, y: number, big = false) => {
      const palette = [colors.accent, '#ece8e1', '#e8c547'];
      for (let i = 0; i < (big ? 22 : 10); i++) {
        const a = Math.random() * Math.PI * 2;
        const v = 80 + Math.random() * (big ? 320 : 180);
        parts.current.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0, max: 0.5 + Math.random() * 0.5, size: 2 + Math.random() * 3, color: palette[i % 3], g: 900 });
      }
    },
    [colors.accent],
  );

  /* ---------- Actions ---------- */
  const jump = useCallback(() => {
    const s = sim.current;
    if (s.ground) {
      s.vy = -560;
      s.ground = null;
    } else s.vy = Math.min(s.vy, -300);
    play('jump');
  }, []);

  const poke = useCallback(() => {
    lastActive.current = Date.now();
    jump();
    flash(pick<Mood>(['happy', 'surprised', 'excited', 'confident'])!, 1500);
    say(pick(conf.events.poke));
  }, [conf, flash, jump, say]);

  const shoot = useCallback(() => {
    const s = sim.current;
    const now = performance.now();
    if (now - s.lastShot < 140) return;
    s.lastShot = now;
    const f = frame.current;
    const sx = s.x + s.facing * SHOULDER.x * S;
    const sy = s.y + SHOULDER.y * S;
    const ca = Math.cos(f.aim);
    const sa = Math.sin(f.aim);
    const mx = sx + s.facing * (MUZZLE.x * ca - MUZZLE.y * sa) * S;
    const my = sy + (MUZZLE.x * sa + MUZZLE.y * ca) * S;
    const speed = 1150;
    bolts.current.push({ x: mx, y: my, vx: s.facing * ca * speed, vy: sa * speed, life: 0 });
    s.recoil = 0.28;
    emit({ x: mx, y: my, color: '#fff3b0', size: 4, max: 0.08 }, 3, 40);
    play('pew');
  }, [S, emit]);

  const pickPlan = useCallback(
    (now: number) => {
      const s = sim.current;
      const r = Math.random();
      const vw = window.innerWidth;
      const candidates = plats.current.els.filter((el) => {
        const rr = el.getBoundingClientRect();
        const top = platTop(el, rr);
        return el !== s.ground && top > NAV + 90 && top < floorY() - 40 && rr.right > 40 && rr.left < vw - 40;
      });
      if (!phone && candidates.length && r < 0.4) {
        const el = pick(candidates)!;
        const rr = el.getBoundingClientRect();
        const lo = Math.max(rr.left + 24, 40);
        const hi = Math.min(rr.right - 24, vw - 40);
        s.plan = { kind: 'fly', el, tx: lo + Math.random() * Math.max(0, hi - lo), until: now + 7000 };
      } else if (r < 0.8) {
        s.plan = { kind: 'run', el: null, tx: 40 + Math.random() * (vw - 80), until: now + 6000 };
      } else s.plan = { kind: 'idle', el: null, tx: s.x, until: now + 2500 + Math.random() * 3000 };
    },
    [floorY, phone],
  );

  /* ---------- The game loop ---------- */
  useEffect(() => {
    if (!prefs.visible) return;
    const cv = canvas.current;
    const ctx = cv?.getContext('2d') ?? null;
    const resize = () => {
      if (!cv) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = window.innerWidth * dpr;
      cv.height = window.innerHeight * dpr;
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let raf = 0;
    let last = performance.now();
    let t = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      t += dt;
      const s = sim.current;
      const f = frame.current;
      const live = !reduceRef.current;
      const m = moodRef.current;
      const vw = window.innerWidth;
      const floor = floorY();
      const halfW = 16 * S;

      // Page elements to stand on, refreshed a few times a second
      if (now - plats.current.at > 500) {
        plats.current = {
          at: now,
          els: Array.from(document.querySelectorAll(PLATFORMS))
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width >= 90 && r.height >= 14 && r.bottom > 0 && r.top < window.innerHeight;
            })
            .slice(0, 40),
        };
      }

      /* --- Decide what to do --- */
      let move = 0;
      let thrust = false;
      if (s.mode === 'play') {
        move = (keys.current.right ? 1 : 0) - (keys.current.left ? 1 : 0);
        thrust = keys.current.up && s.fuel > 0.02;
        if (keys.current.down && s.ground instanceof Element) {
          s.ignore = s.ground;
          s.ignoreUntil = now + 350;
          s.ground = null;
        }
      } else if (s.mode === 'ai' && live && m !== 'sleepy') {
        const p = s.plan;
        if (now > p.until) pickPlan(now);
        else if (p.kind === 'run') {
          const dx = p.tx - s.x;
          if (Math.abs(dx) < 8) s.plan = { kind: 'idle', el: null, tx: s.x, until: now + 2000 + Math.random() * 4000 };
          else move = Math.sign(dx);
        } else if (p.kind === 'fly' && p.el) {
          const rr = p.el.getBoundingClientRect();
          const top = platTop(p.el, rr);
          if (s.ground === p.el) s.plan = { kind: 'idle', el: null, tx: s.x, until: now + 3000 + Math.random() * 4000 };
          else if (top < NAV + 40 || top > floor) pickPlan(now);
          else {
            const dx = p.tx - s.x;
            move = Math.abs(dx) > 10 ? Math.sign(dx) : 0;
            const over = s.x > rr.left + 6 && s.x < rr.right - 6;
            if (top > s.y + 8 && s.ground instanceof Element) {
              s.ignore = s.ground;
              s.ignoreUntil = now + 350;
              s.ground = null;
            }
            thrust = s.y > top - (over ? 6 : 46);
          }
        }
      }

      /* --- Physics --- */
      if (s.mode === 'held') {
        const k = 1 - Math.exp(-20 * dt);
        s.x += (clamp(s.hx, halfW, vw - halfW) - s.x) * k;
        s.y += (clamp(s.hy, NAV + 70 * S, floor) - s.y) * k;
        s.ground = null;
      } else {
        const speed = phone ? 150 : 230;
        const accel = s.ground ? 2000 : 900;
        if (move) s.vx = damp(s.vx, move * speed, accel / speed, dt);
        else s.vx *= Math.exp(-(s.ground ? 12 : 0.8) * dt);
        if (move && s.mode !== 'play') s.facing = move > 0 ? 1 : -1;

        s.thrust = thrust;
        if (thrust) {
          s.vy = Math.max(s.vy - JET * dt, -430);
          s.ground = null;
          if (s.mode === 'play') s.fuel = Math.max(0, s.fuel - 0.42 * dt);
          // Flame and smoke from the nozzle
          const nx = s.x + s.facing * NOZZLE.x * S;
          const ny = s.y + NOZZLE.y * S;
          if (live) {
            emit({ x: nx, y: ny, vx: 0, vy: 320, color: Math.random() < 0.5 ? '#ffd34d' : '#ff8a2a', size: 3 + Math.random() * 2, max: 0.18 }, 2, 70);
            if (Math.random() < 0.5) emit({ x: nx, y: ny + 6, vx: 0, vy: 90, color: 'rgba(141,144,153,0.55)', size: 4 + Math.random() * 4, max: 0.7, g: -60 }, 1, 50);
          }
          if (now - s.lastJet > 90) {
            s.lastJet = now;
            play('jet');
          }
        } else if (s.ground) s.fuel = Math.min(1, s.fuel + 0.5 * dt);

        if (!s.ground) s.vy += GRAVITY * (outfitRef.current === 'astronaut' ? LOW_G : 1) * dt;
        const prevY = s.y;
        s.x += s.vx * dt;
        s.y += s.vy * dt;

        // Walls and ceiling
        if (s.x < halfW) [s.x, s.vx] = [halfW, Math.abs(s.vx) * 0.3];
        if (s.x > vw - halfW) [s.x, s.vx] = [vw - halfW, -Math.abs(s.vx) * 0.3];
        const ceiling = NAV - HEAD_TOP * S;
        if (s.y < ceiling) [s.y, s.vy] = [ceiling, Math.max(0, s.vy)];

        // Riding the platform he stands on as the page scrolls
        if (s.ground instanceof Element) {
          const rr = s.ground.getBoundingClientRect();
          const top = platTop(s.ground, rr);
          if (s.x < rr.left - 2 || s.x > rr.right + 2 || top < ceiling || top > floor) s.ground = null;
          else [s.y, s.vy] = [top, 0];
        }

        // Landing on the floor or on a page element (one-way platforms)
        const land = (y: number, g: 'floor' | Element) => {
          const impact = s.vy;
          s.y = y;
          s.vy = 0;
          s.ground = g;
          if (impact > 500 && live) {
            s.squash = impact > 1100 ? 1.32 : 1.16;
            for (let i = 0; i < 6; i++) emit({ x: s.x + (Math.random() - 0.5) * 20, y, vx: (Math.random() - 0.5) * 160, vy: -40 - Math.random() * 60, color: 'rgba(201,197,190,0.7)', size: 3, max: 0.4 });
            play('land');
          }
          if (impact > 1300) {
            s.health = Math.max(0.1, s.health - 0.25);
            if (s.mode !== 'play') {
              flash('angry', 2200);
              say(pick(conf.events.throw));
            }
          }
        };
        if (!s.ground && s.vy >= 0) {
          if (s.y >= floor) land(floor, 'floor');
          else {
            for (const el of plats.current.els) {
              if (el === s.ignore && now < s.ignoreUntil) continue;
              const rr = el.getBoundingClientRect();
              const top = platTop(el, rr);
              if (top < ceiling || prevY > top + 1 || s.y < top) continue;
              if (s.x < rr.left + 4 || s.x > rr.right - 4) continue;
              land(top, el);
              break;
            }
          }
        }
        if (s.ground === 'floor') s.y = floor;
      }
      s.health = Math.min(1, s.health + 0.04 * dt);

      /* --- Aim at the pointer --- */
      const shx = s.x + s.facing * SHOULDER.x * S;
      const shy = s.y + SHOULDER.y * S;
      const p = pointer.current;
      const dxp = p.x - shx;
      const dyp = p.y - shy;
      const lowered = FACES[m].lowered && s.mode !== 'play';
      let aim = s.thrust || !s.ground ? 0.35 : 0.75;
      if (p.active && !lowered) {
        // Standing still he turns to face the cursor; on the move he only aims if it is ahead of him
        if ((s.mode === 'play' || !move) && Math.abs(dxp) > 10) s.facing = dxp > 0 ? 1 : -1;
        if (Math.sign(dxp) === s.facing || s.mode === 'play') aim = clamp(Math.atan2(dyp, dxp * s.facing), -1.35, 1.25);
      }
      if (s.mode === 'held') aim = -1.1;

      /* --- Pose --- */
      let legF = 0;
      let legB = 4;
      let bob = live ? Math.sin(t * 2.4) * 0.35 : 0;
      let tilt = 0;
      if (s.mode === 'held') {
        const sw = Math.sin(t * 9) * 22;
        legF = sw;
        legB = -sw;
        tilt = clamp(-s.vx * 0.01, -12, 12);
      } else if (!s.ground) {
        legF = s.thrust ? 16 + Math.sin(t * 16) * 4 : 24;
        legB = s.thrust ? 26 + Math.cos(t * 16) * 4 : -10;
        tilt = clamp(s.vx * 0.035, -14, 14);
      } else if (Math.abs(s.vx) > 20) {
        s.phase += Math.abs(s.vx) * dt * 0.07;
        const sw = Math.sin(s.phase);
        // Moving backwards while aiming reverses the stride, like in the game
        const dir = Math.sign(s.vx) === s.facing ? 1 : -1;
        legF = -sw * 38 * dir;
        legB = sw * 38 * dir;
        bob = -Math.abs(Math.cos(s.phase)) * 1.6;
        tilt = s.facing * dir * 5;
        const k = Math.floor(s.phase / Math.PI);
        if (k !== s.lastStep) {
          s.lastStep = k;
          play('step');
        }
      }
      if (live && s.mode === 'ai' && s.ground && !move && m === 'excited') bob -= Math.abs(Math.sin(t * 6)) * 2;
      let headTilt = clamp(aim * 0.3, -0.35, 0.3);
      if (m === 'thinking') headTilt = -0.28;
      if (m === 'sleepy') headTilt = 0.35 + Math.sin(t * 1.2) * 0.05;
      if (m === 'confused') headTilt = -0.2 + Math.sin(t * 3) * 0.08;

      if (live) {
        const acc = -200 * (s.squash - 1) - 14 * s.squashV;
        s.squashV += acc * dt;
        s.squash += s.squashV * dt;
      } else s.squash = 1;
      s.recoil = damp(s.recoil, 0, 14, dt);

      if (now > s.nextBlink) {
        s.blinkUntil = now + 120;
        s.nextBlink = now + 2500 + Math.random() * 3500;
      }

      f.facing = s.facing;
      f.aim = damp(f.aim, aim, s.mode === 'play' ? 30 : 12, dt);
      f.headTilt = damp(f.headTilt, headTilt, 10, dt);
      f.legF = damp(f.legF, legF, 24, dt);
      f.legB = damp(f.legB, legB, 24, dt);
      f.tilt = damp(f.tilt, tilt, 10, dt);
      f.bob = bob;
      f.squash = s.squash;
      f.blink = now < s.blinkUntil ? 0.1 : 1;
      f.recoil = s.recoil;
      applyFrame(rig.current, f);

      const top = s.y - FEET;
      if (wrap.current) wrap.current.style.transform = `translate3d(${(s.x - W / 2).toFixed(1)}px, ${top.toFixed(1)}px, 0)`;

      /* --- Bolts --- */
      for (const b of bolts.current) {
        b.life += dt;
        b.vy += 220 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.x < 0 || b.x > vw || b.y < 0 || b.y > window.innerHeight || b.life > 1.6) {
          burst(clamp(b.x, 0, vw), clamp(b.y, 0, window.innerHeight));
          b.life = 99;
          continue;
        }
        for (const el of plats.current.els) {
          const rr = el.getBoundingClientRect();
          if (b.x > rr.left && b.x < rr.right && b.y > rr.top && b.y < rr.bottom) {
            burst(b.x, b.y, true);
            b.life = 99;
            el.classList.remove('buddy-hit');
            void (el as HTMLElement).offsetWidth;
            el.classList.add('buddy-hit');
            window.setTimeout(() => el.classList.remove('buddy-hit'), 400);
            hitCount.current += 1;
            setHits(hitCount.current);
            play('hit');
            if (hitCount.current % 5 === 0) flash('excited', 1200);
            break;
          }
        }
      }
      bolts.current = bolts.current.filter((b) => b.life < 99);

      /* --- Draw particles, bolts and the selection ring --- */
      if (ctx) {
        ctx.clearRect(0, 0, vw, window.innerHeight);
        for (const q of parts.current) {
          q.life += dt;
          q.vy += q.g * dt;
          q.x += q.vx * dt;
          q.y += q.vy * dt;
          const a = 1 - q.life / q.max;
          if (a <= 0) continue;
          ctx.globalAlpha = a;
          ctx.fillStyle = q.color;
          ctx.fillRect(Math.round(q.x - q.size / 2), Math.round(q.y - q.size / 2), q.size, q.size);
        }
        parts.current = parts.current.filter((q) => q.life < q.max);
        ctx.globalAlpha = 1;
        for (const b of bolts.current) {
          ctx.fillStyle = colors.accent;
          const len = 3;
          for (let i = 0; i < len; i++) {
            ctx.globalAlpha = 1 - i / len;
            ctx.fillRect(Math.round(b.x - b.vx * 0.006 * i) - 2, Math.round(b.y - b.vy * 0.006 * i) - 2, 5, 5);
          }
        }
        ctx.globalAlpha = 1;
        if ((s.hover || s.mode === 'play') && s.ground) {
          ctx.strokeStyle = colors.accent;
          ctx.lineWidth = 2;
          ctx.globalAlpha = 0.8;
          ctx.beginPath();
          ctx.ellipse(s.x, s.y + 1, 20 * S * 0.9, 5 * S * 0.9, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }

      /* --- Health and fuel bars above his head in play mode --- */
      const headTop = top + (HEAD_TOP - VB.y) * S;
      if (hud.current) {
        hud.current.style.transform = `translate3d(${(s.x - 28).toFixed(1)}px, ${(headTop - 22).toFixed(1)}px, 0)`;
        if (hudHealth.current) hudHealth.current.style.width = `${(s.health * 100).toFixed(0)}%`;
        if (hudFuel.current) hudFuel.current.style.width = `${(s.fuel * 100).toFixed(0)}%`;
      }

      /* --- Speech bubble above his head --- */
      const bub = bubble.current;
      if (bub) {
        const bw = bub.offsetWidth;
        const bh = bub.offsetHeight;
        let bx = clamp(s.x - bw / 2, 8, vw - bw - 8);
        let by = headTop - bh - (s.mode === 'play' ? 30 : 8);
        let beside = false;
        if (by < NAV) {
          beside = true;
          by = headTop + 6;
          bx = s.x + W * 0.45 + bw < vw - 8 ? s.x + W * 0.45 : s.x - W * 0.45 - bw;
        }
        bub.style.transform = `translate3d(${bx.toFixed(1)}px, ${by.toFixed(1)}px, 0)`;
        bub.style.setProperty('--tail', `${clamp(s.x - bx, 18, bw - 18).toFixed(1)}px`);
        bub.dataset.beside = beside ? '1' : '0';
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [prefs.visible, S, W, FEET, phone, floorY, pickPlan, emit, burst, flash, say, conf, colors.accent]);

  /* Dev only: window.__buddy.flash('angry') previews an expression */
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __buddy?: unknown }).__buddy = { flash, sim: sim.current, shoot, plats, pointer, keys };
  }, [flash, shoot]);

  /* ---------- Suit up: a beam comes down, he flashes white, and steps out in the other outfit ---------- */
  useEffect(() => {
    const want: Outfit = conf.outfits?.[pathname] ?? 'casual';
    if (want === outfitRef.current) return;
    const change = () => {
      outfitRef.current = want;
      setOutfit(want);
    };
    if (reduceRef.current || !prefs.visible) {
      change();
      return;
    }
    setSuiting((n) => n + 1);
    play('suit');
    const s = sim.current;
    const swap = window.setTimeout(() => {
      change();
      s.squash = 1.18;
      s.squashV = -2;
      // Stars burst out of the beam, drifting up when he suits up and settling when he takes the suit off
      const up = want === 'astronaut';
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = 60 + Math.random() * 220;
        parts.current.push({
          x: s.x + (Math.random() - 0.5) * W * 0.5,
          y: s.y - Math.random() * H * 0.9,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v * 0.6 + (up ? -80 : 40),
          life: 0,
          max: 0.6 + Math.random() * 0.6,
          size: 2 + Math.round(Math.random() * 2),
          color: ['#ffffff', '#c4b5fd', '#a78bfa', '#e8c547'][i % 4],
          g: up ? -40 : 260,
        });
      }
    }, SUIT_SWAP);
    const done = window.setTimeout(() => setSuiting(0), SUIT_DONE);
    return () => {
      window.clearTimeout(swap);
      window.clearTimeout(done);
      // Navigated away mid-beam: finish the change at once so he never sticks half suited
      change();
      setSuiting(0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  /* ---------- Page changes set the mood and a line ---------- */
  useEffect(() => {
    const rc = routeConf(conf, pathname);
    baseMood.current = rc.mood;
    setMood(rc.mood);
    play('page');
    const step = tourRef.current !== null ? conf.tour[tourRef.current] : undefined;
    if (step && step.path === pathname) say(step.line, 9000);
    else if (!phone && sim.current.mode !== 'play') say(pick(rc.lines));
    sim.current.plan.until = performance.now() + 1500;
    plats.current.at = 0;
    bottomArmedAt.current = performance.now() + 1500;
    bottomFired.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  /* ---------- Site events ---------- */
  useEffect(
    () =>
      buddy.on((e) => {
        switch (e.type) {
          case 'copied':
            flash('happy');
            jump();
            say(pick(conf.events.copied));
            break;
          case 'sent':
            flash('excited', 3000);
            jump();
            play('success');
            say(pick(conf.events.sent));
            break;
          case 'hoverProject':
            if (phone || sim.current.mode === 'play' || Date.now() - lastHover.current < 6000) break;
            lastHover.current = Date.now();
            say(pick(conf.events.hoverProject)?.replace('{title}', e.title), 3500);
            break;
          case 'bottom':
            if (phone || sim.current.mode === 'play') break;
            flash('excited', 2500);
            say(pick(conf.events.bottom));
            break;
          default:
            break;
        }
      }),
    [conf, flash, jump, say, phone],
  );

  /* ---------- Pointer, sleep and wake ---------- */
  useEffect(() => {
    const wake = () => {
      const wasAsleep = moodRef.current === 'sleepy' && baseMood.current !== 'sleepy';
      lastActive.current = Date.now();
      if (wasAsleep) {
        flash('surprised', 1200);
        say(pick(conf.events.wake));
      }
    };
    const move = (e: PointerEvent) => {
      pointer.current = { x: e.clientX, y: e.clientY, active: e.pointerType === 'mouse' };
      wake();
    };
    const leave = () => (pointer.current.active = false);
    const tick = window.setInterval(() => {
      const s = sim.current;
      if (Date.now() - lastActive.current > SLEEP_AFTER && moodRef.current !== 'sleepy' && s.mode === 'ai' && s.ground) {
        setMood('sleepy');
        say(pick(conf.events.sleep), 60_000);
      }
    }, 2000);
    const scrolled = () => {
      wake();
      // Only a real scroll to the end of a long page counts: navigation resets the scroll to the top
      // while the next page is still short, which used to look like "reached the bottom"
      const doc = document.documentElement;
      if (performance.now() < bottomArmedAt.current || bottomFired.current) return;
      if (doc.scrollHeight < window.innerHeight * 1.4 || window.scrollY < 200) return;
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 4) {
        bottomFired.current = true;
        buddy.emit({ type: 'bottom' });
      }
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    window.addEventListener('keydown', wake);
    window.addEventListener('scroll', scrolled, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      window.removeEventListener('keydown', wake);
      window.removeEventListener('scroll', scrolled);
      window.clearInterval(tick);
    };
  }, [conf, flash, say, setMood]);

  /* ---------- Play mode: keyboard to move, mouse to aim, click to shoot ---------- */
  const stopPlay = useCallback(() => {
    sim.current.mode = 'ai';
    keys.current = { left: false, right: false, up: false, down: false };
    setPlaying(false);
    document.documentElement.classList.remove('buddy-playing');
    flash('happy', 1500);
    say(pick(conf.events.stop));
  }, [conf, flash, say]);

  const startPlay = () => {
    const s = sim.current;
    s.mode = 'play';
    s.fuel = 1;
    s.health = 1;
    hitCount.current = 0;
    setHits(0);
    setPlaying(true);
    setTour(null);
    document.documentElement.classList.add('buddy-playing');
    baseMood.current = 'focused';
    flash('confident', 1200);
    say(pick(conf.events.play), 7000);
  };

  useEffect(() => {
    if (!playing) return;
    const map: Record<string, keyof typeof keys.current> = {
      a: 'left',
      arrowleft: 'left',
      d: 'right',
      arrowright: 'right',
      w: 'up',
      arrowup: 'up',
      ' ': 'up',
      s: 'down',
      arrowdown: 'down',
    };
    const inUi = (t: EventTarget | null) => t instanceof Node && (!!toolbar.current?.contains(t) || !!bubble.current?.contains(t));
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return stopPlay();
      const k = map[e.key.toLowerCase()];
      if (!k) return;
      e.preventDefault();
      keys.current[k] = true;
    };
    const up = (e: KeyboardEvent) => {
      const k = map[e.key.toLowerCase()];
      if (k) keys.current[k] = false;
    };
    const fire = (e: PointerEvent) => {
      if (e.button !== 0 || inUi(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      shoot();
    };
    const block = (e: MouseEvent) => {
      if (inUi(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('pointerdown', fire, true);
    window.addEventListener('click', block, true);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('pointerdown', fire, true);
      window.removeEventListener('click', block, true);
    };
  }, [playing, shoot, stopPlay]);

  /* ---------- Drag, throw, poke ---------- */
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || sim.current.mode === 'play') return;
    e.preventDefault();
    const s = sim.current;
    const start = { x: e.clientX, y: e.clientY, ox: s.x - e.clientX, oy: s.y - e.clientY };
    const samples: { x: number; y: number; t: number }[] = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
    let moved = false;
    lastActive.current = Date.now();
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 6) {
        moved = true;
        s.mode = 'held';
        flash('surprised', 60_000);
        say(pick(conf.events.pickup), 2500);
      }
      if (!moved) return;
      s.hx = ev.clientX + start.ox;
      s.hy = ev.clientY + start.oy;
      const now = performance.now();
      samples.push({ x: ev.clientX, y: ev.clientY, t: now });
      while (samples.length > 2 && now - samples[0].t > 90) samples.shift();
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (!moved) {
        poke();
        return;
      }
      const a = samples[0];
      const z = samples[samples.length - 1];
      const span = Math.max((z.t - a.t) / 1000, 0.016);
      const k = Math.min(1, 1600 / Math.max(1, Math.hypot(z.x - a.x, z.y - a.y) / span));
      s.vx = ((z.x - a.x) / span) * k;
      s.vy = ((z.y - a.y) / span) * k;
      s.mode = 'ai';
      s.plan = { kind: 'idle', el: null, tx: s.x, until: performance.now() + 4000 };
      if (Math.hypot(s.vx, s.vy) > 300) {
        play('whoosh');
        flash('excited', 1400);
      } else {
        flash('happy', 1200);
        say(pick(conf.events.drop), 2500);
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (sim.current.mode === 'play') return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      poke();
    }
  };

  /* ---------- Preferences ---------- */
  const update = (p: Partial<typeof prefs>) => {
    const next = { ...prefs, ...p };
    setPrefs(next);
    writePrefs(next);
    if (p.sound !== undefined) {
      setSoundEnabled(p.sound);
      if (p.sound) play('happy');
    }
    if (p.visible === false && playing) stopPlay();
  };
  useEffect(() => setSoundEnabled(prefs.sound), [prefs.sound]);

  /* ---------- Guided tour ---------- */
  const startTour = () => {
    if (playing) stopPlay();
    setTour(0);
    if (pathname === conf.tour[0].path) say(conf.tour[0].line, 9000);
    else navigate(conf.tour[0].path);
    flash('excited', 1500);
  };
  const nextStop = () => {
    if (tourRef.current === null) return;
    const n = tourRef.current + 1;
    if (n >= conf.tour.length) {
      setTour(null);
      flash('happy');
      return;
    }
    setTour(n);
    navigate(conf.tour[n].path);
  };

  if (!prefs.visible)
    return (
      <button
        type="button"
        onClick={() => update({ visible: true })}
        className="mono fixed bottom-4 right-4 z-30 inline-flex h-9 items-center gap-2 rounded-full px-4"
        style={{ background: 'var(--surface)', border: '1px solid var(--line-strong)' }}
      >
        <span className="h-[7px] w-[7px]" style={{ background: 'var(--accent)' }} aria-hidden="true" />
        Show {conf.name}
      </button>
    );

  const touring = tour !== null;
  const btn = 'mono inline-flex h-7 items-center gap-1.5 rounded-full px-3 hover:bg-[rgba(236,232,225,0.08)]';
  return (
    <>
      <canvas ref={canvas} className="pointer-events-none fixed inset-0 z-[39]" style={{ width: '100vw', height: '100vh' }} aria-hidden="true" />

      <div
        ref={wrap}
        role="button"
        tabIndex={0}
        aria-label={`${conf.name}. Press Enter to make him jump.`}
        className={`buddy fixed left-0 top-0 z-40 select-none${suiting ? ' buddy-suiting' : ''}`}
        style={{ width: W, height: H, pointerEvents: 'none', touchAction: 'none', willChange: 'transform', transform: 'translate3d(-999px,-999px,0)' }}
        onPointerDown={onPointerDown}
        onPointerOver={() => (sim.current.hover = true)}
        onPointerOut={() => (sim.current.hover = false)}
        onKeyDown={onKeyDown}
      >
        {suiting > 0 && (
          <span key={suiting} className="buddy-beam" aria-hidden="true">
            <span className="buddy-beam-col" />
            <span className="buddy-beam-ring" />
            <span className="buddy-beam-ring buddy-beam-ring-2" />
          </span>
        )}
        <Militia mood={mood} c={colors} rig={rig.current} uid={uid} outfit={outfit} />
      </div>

      {playing && (
        <div ref={hud} className="pointer-events-none fixed left-0 top-0 z-40 w-14" aria-hidden="true">
          <p className="mono text-center text-[9px]" style={{ color: 'var(--paper)', letterSpacing: '0.08em' }}>
            NIMNA
          </p>
          <span className="mt-0.5 block h-[4px] w-full overflow-hidden" style={{ background: 'rgba(0,0,0,0.5)' }}>
            <span ref={hudHealth} className="block h-full" style={{ background: 'var(--accent)' }} />
          </span>
          <span className="mt-[2px] block h-[3px] w-full overflow-hidden" style={{ background: 'rgba(0,0,0,0.5)' }}>
            <span ref={hudFuel} className="block h-full" style={{ background: '#e8c547' }} />
          </span>
        </div>
      )}

      <div ref={bubble} className="buddy-bubble fixed left-0 top-0 z-40" style={{ transform: 'translate3d(-999px,-999px,0)' }}>
        <AnimatePresence mode="wait">
          {line && (
            <motion.div
              key={line}
              initial={{ opacity: 0, y: 8, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.18 }}
              className="relative w-max max-w-[220px] rounded-[14px] px-4 py-3 text-[14px] leading-snug md:max-w-[260px]"
              style={{ background: 'var(--paper)', color: 'var(--ink)', fontWeight: 400 }}
              role="status"
            >
              {line}
              {touring && (
                <span className="mt-2 flex gap-2">
                  <button type="button" onClick={nextStop} className="mono rounded-full px-3 py-1" style={{ background: 'var(--ink)', color: 'var(--paper)' }}>
                    {tour! + 1 < conf.tour.length ? `Next (${tour! + 1}/${conf.tour.length})` : 'Finish'}
                  </button>
                  <button type="button" onClick={() => setTour(null)} className="mono rounded-full px-3 py-1" style={{ border: '1px solid var(--ink)' }}>
                    Stop
                  </button>
                </span>
              )}
              <span className="buddy-tail" aria-hidden="true" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div ref={toolbar} className="fixed bottom-2 right-2 z-[41] flex items-center gap-1 rounded-full p-1 md:bottom-4 md:right-4" style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
        {playing ? (
          <>
            <span className="mono px-2" style={{ color: 'var(--accent)' }} aria-live="polite">
              Hits {hits}
            </span>
            <button type="button" onClick={stopPlay} className={btn}>
              Stop <kbd className="opacity-60">Esc</kbd>
            </button>
          </>
        ) : (
          <>
            {!phone && (
              <button type="button" onClick={startPlay} className={btn} title="Fly and shoot with the keyboard and mouse">
                <Gamepad2 size={14} aria-hidden="true" />
                Play
              </button>
            )}
            <button type="button" onClick={touring ? nextStop : startTour} className={btn}>
              <Footprints size={13} aria-hidden="true" />
              {touring ? 'Next' : 'Tour'}
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => update({ sound: !prefs.sound })}
          aria-pressed={prefs.sound}
          aria-label={prefs.sound ? 'Turn sound off' : 'Turn sound on'}
          title={prefs.sound ? 'Sound on' : 'Sound off'}
          className="grid h-7 w-7 place-items-center rounded-full hover:bg-[rgba(236,232,225,0.08)]"
          style={{ color: prefs.sound ? 'var(--accent)' : undefined }}
        >
          {prefs.sound ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />}
        </button>
        <button type="button" onClick={() => update({ visible: false })} aria-label={`Hide ${conf.name}`} title="Hide" className="grid h-7 w-7 place-items-center rounded-full hover:bg-[rgba(236,232,225,0.08)]">
          <X size={14} aria-hidden="true" />
        </button>
      </div>
      <span className="sr-only" aria-live="polite">
        {conf.name} looks {mood}
      </span>
    </>
  );
}

export default function Companion() {
  const { data } = useContent('companion');
  if (!data) return null;
  return <Buddy conf={data.companion} />;
}
