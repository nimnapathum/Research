import { useEffect, useRef, useState } from 'react';

/**
 * The night sky over the hero's green planet: twinkling stars that drift with the pointer,
 * a pixel satellite on a tilted orbit that passes behind the planet, and the odd shooting star.
 * Drawn on one canvas laid over the hero image; a still sky when motion is reduced.
 */
export function HeroSky({ reduce }: { reduce: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    let w = 0;
    let h = 0;
    let dpr = 1;
    type Star = { x: number; y: number; z: number; r: number; tw: number; ph: number };
    let stars: Star[] = [];
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = cv.clientWidth;
      h = cv.clientHeight;
      cv.width = w * dpr;
      cv.height = h * dpr;
      const n = Math.round((w * h) / 5200);
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: Math.random() * h * 0.92,
        z: 0.2 + Math.random() * 0.8, // depth: near stars move more with the pointer
        r: Math.random() < 0.9 ? 1 : 2,
        tw: 0.6 + Math.random() * 2.2,
        ph: Math.random() * Math.PI * 2,
      }));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);

    // Pointer parallax, eased
    const target = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      target.x = e.clientX / window.innerWidth - 0.5;
      target.y = e.clientY / window.innerHeight - 0.5;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    let meteor: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
    let nextMeteor = performance.now() + 2500;
    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(cv);

    const ORBIT_PERIOD = 26; // seconds per lap
    const drawSatellite = (x: number, y: number, behind: boolean, s: number) => {
      ctx.globalAlpha = behind ? 0.18 : 1;
      const p = Math.max(1, Math.round(2 * s)); // pixel size
      const px = (dx: number, dy: number, c: string, ww = 1, hh = 1) => {
        ctx.fillStyle = c;
        ctx.fillRect(Math.round(x + dx * p), Math.round(y + dy * p), ww * p, hh * p);
      };
      px(-1, -1, '#ece8e1', 3, 3); // body
      px(0, 0, '#79c043'); // status light
      px(-5, 0, '#5a8fd6', 3, 1); // solar panels
      px(3, 0, '#5a8fd6', 3, 1);
      px(-2, 0, '#8d9099');
      px(2, 0, '#8d9099');
      px(0, -2, '#8d9099'); // antenna
      ctx.globalAlpha = 1;
    };

    let raf = 0;
    const t0 = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      const t = (now - t0) / 1000;
      cur.x += (target.x - cur.x) * 0.05;
      cur.y += (target.y - cur.y) * 0.05;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      for (const s of stars) {
        const a = reduce ? 0.7 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.tw + s.ph));
        const x = s.x - cur.x * 26 * s.z;
        const y = s.y - cur.y * 16 * s.z;
        ctx.globalAlpha = a * (0.45 + s.z * 0.55);
        ctx.fillStyle = s.r > 1 ? '#f4f1e8' : '#d9d6cf';
        ctx.fillRect(Math.round(x), Math.round(y), s.r, s.r);
      }
      ctx.globalAlpha = 1;

      // Orbit around the glowing planet, tilted a little, with the far half hidden behind it
      const cx = w * 0.5 - cur.x * 10;
      const cy = h * 0.47 - cur.y * 6;
      const rx = Math.min(w * 0.46, 620);
      const ry = rx * 0.13;
      const tilt = -0.07;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);
      ctx.setLineDash([2, 7]);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(236,232,225,0.16)';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2); // far half, faint
      ctx.stroke();
      ctx.strokeStyle = 'rgba(121,192,67,0.4)';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI); // near half
      ctx.stroke();
      ctx.setLineDash([]);
      const ang = reduce ? 0.9 : (t / ORBIT_PERIOD) * Math.PI * 2 + 0.9;
      const sx = Math.cos(ang) * rx;
      const sy = Math.sin(ang) * ry;
      const behind = Math.sin(ang) < 0 && Math.abs(Math.cos(ang)) < 0.55;
      drawSatellite(sx, sy, behind, w < 700 ? 0.8 : 1);
      ctx.restore();

      // A shooting star every so often, across the top of the sky
      if (!reduce) {
        if (!meteor && now > nextMeteor) {
          const fromLeft = Math.random() < 0.5;
          meteor = { x: fromLeft ? w * (0.05 + Math.random() * 0.4) : w * (0.55 + Math.random() * 0.4), y: h * (0.04 + Math.random() * 0.2), vx: (fromLeft ? 1 : -1) * (520 + Math.random() * 260), vy: 160 + Math.random() * 90, life: 0 };
        }
        if (meteor) {
          meteor.life += 1 / 60;
          meteor.x += meteor.vx / 60;
          meteor.y += meteor.vy / 60;
          const fade = Math.max(0, 1 - meteor.life / 0.9);
          const g = ctx.createLinearGradient(meteor.x, meteor.y, meteor.x - meteor.vx * 0.16, meteor.y - meteor.vy * 0.16);
          g.addColorStop(0, `rgba(244,241,232,${fade})`);
          g.addColorStop(1, 'rgba(244,241,232,0)');
          ctx.strokeStyle = g;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(meteor.x, meteor.y);
          ctx.lineTo(meteor.x - meteor.vx * 0.16, meteor.y - meteor.vy * 0.16);
          ctx.stroke();
          if (fade <= 0) {
            meteor = null;
            nextMeteor = now + 6000 + Math.random() * 9000;
          }
        }
      }
      if (reduce) cancelAnimationFrame(raf); // one still frame is enough
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
    };
  }, [reduce]);

  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
}

/** Cycles through a few words in place, with a short scramble between them. */
export function CyclingWord({ words, reduce, every = 2600 }: { words: string[]; reduce: boolean; every?: number }) {
  const [i, setI] = useState(0);
  const [text, setText] = useState(words[0] ?? '');
  useEffect(() => {
    if (reduce || words.length < 2) return;
    let scramble = 0;
    const id = window.setInterval(() => {
      setI((n) => {
        const next = (n + 1) % words.length;
        const word = words[next];
        let k = 0;
        const glyphs = '01<>/*+#';
        window.clearInterval(scramble);
        scramble = window.setInterval(() => {
          k++;
          const done = Math.floor((k / 8) * word.length);
          setText(word.slice(0, done) + Array.from(word.slice(done), (ch) => (ch === ' ' ? ' ' : glyphs[Math.floor(Math.random() * glyphs.length)])).join(''));
          if (done >= word.length) window.clearInterval(scramble);
        }, 40);
        return next;
      });
    }, every);
    return () => {
      window.clearInterval(id);
      window.clearInterval(scramble);
    };
  }, [words, reduce, every]);
  return (
    <span style={{ color: 'var(--accent)' }} aria-live="off">
      <span aria-hidden="true">{reduce ? words.join(', ') : text}</span>
      <span className="sr-only">{words[i]}</span>
    </span>
  );
}

/** Colombo local time, ticking once a minute, for the hero's coordinates readout. */
export function LocalTime({ zone }: { zone: string }) {
  const fmt = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: zone });
  const [now, setNow] = useState(fmt);
  useEffect(() => {
    const id = window.setInterval(() => setNow(fmt()), 20_000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zone]);
  return <>{now}</>;
}
