import { useEffect, useRef } from 'react';

/**
 * The night behind "Work with me": a sky that slowly turns around the pole star and leaves faint
 * trails, a band of Milky Way, the odd shooting star, a green aurora breathing on the horizon,
 * two hills with swaying grass, and on the near hill someone at a glowing laptop beside a
 * telescope, with fireflies drifting over the grass. One canvas, paused when off screen,
 * a single still frame when motion is reduced.
 */
export function NightScene({ reduce }: { reduce: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    let w = 0;
    let h = 0;
    let dpr = 1;
    type Star = { r: number; a: number; size: number; tw: number; ph: number; b: number };
    type Fly = { x: number; y: number; vx: number; vy: number; ph: number };
    let stars: Star[] = [];
    let flies: Fly[] = [];
    let pole = { x: 0, y: 0 };
    const rand = (a: number, b: number) => a + Math.random() * (b - a);

    const setup = () => {
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = cv.clientWidth;
      h = cv.clientHeight;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      pole = { x: w * 0.86, y: -h * 0.08 };
      const reach = Math.hypot(w, h) * 1.1;
      const n = Math.round((w * h) / 2600);
      stars = Array.from({ length: n }, () => ({ r: Math.sqrt(Math.random()) * reach, a: Math.random() * Math.PI * 2, size: Math.random() < 0.1 ? 2.6 : Math.random() < 0.45 ? 1.8 : 1.2, tw: rand(0.5, 2.5), ph: rand(0, 6.28), b: rand(0.55, 1) }));
      // Milky Way: a dense, dim band across the sky
      for (let i = 0; i < n * 1.4; i++) {
        const along = Math.random();
        const x = w * (-0.1 + along * 1.2);
        const y = h * (0.75 - along * 0.75) + (Math.random() + Math.random() + Math.random() - 1.5) * h * 0.12;
        const dx = x - pole.x;
        const dy = y - pole.y;
        stars.push({ r: Math.hypot(dx, dy), a: Math.atan2(dy, dx), size: 1, tw: rand(0.3, 1.2), ph: rand(0, 6.28), b: rand(0.15, 0.5) });
      }
      flies = Array.from({ length: Math.round(w / 45) }, () => ({ x: rand(0, w), y: rand(h * 0.72, h * 0.97), vx: rand(-8, 8), vy: rand(-5, 5), ph: rand(0, 6.28) }));
    };
    setup();
    const ro = new ResizeObserver(() => {
      setup();
      if (reduce) draw(0);
    });
    ro.observe(cv);

    const target = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      target.x = (e.clientX - r.left) / r.width - 0.5;
      target.y = (e.clientY - r.top) / r.height - 0.5;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { rootMargin: '100px' });
    io.observe(cv);

    let meteor: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
    let nextMeteor = 2000;

    // Hill outlines: y for a given x
    const farHill = (x: number) => h * 0.8 - Math.sin(x / w * 3.1 + 0.6) * h * 0.05 - Math.sin(x / w * 7.3) * h * 0.012;
    const nearHill = (x: number) => h * 0.9 - Math.sin(x / w * 2.2 + 2.3) * h * 0.07 - Math.sin(x / w * 9) * h * 0.008;

    const ROT = 0.006; // radians per second the sky turns
    let last = performance.now();
    let t = 0;
    let raf = 0;

    const draw = (dt: number) => {
      t += dt;
      cur.x += (target.x - cur.x) * Math.min(1, dt * 3);
      cur.y += (target.y - cur.y) * Math.min(1, dt * 3);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Sky
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#04070e');
      sky.addColorStop(0.55, '#0a1728');
      sky.addColorStop(0.82, '#123049');
      sky.addColorStop(1, '#0b1a26');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Milky Way haze: a soft diagonal band
      ctx.save();
      ctx.translate(w * 0.5 - cur.x * 14, h * 0.4 - cur.y * 8);
      ctx.rotate(-Math.atan2(h * 0.75, w * 1.2));
      const band = ctx.createLinearGradient(0, -h * 0.22, 0, h * 0.22);
      band.addColorStop(0, 'rgba(150,170,230,0)');
      band.addColorStop(0.5, 'rgba(150,170,230,0.09)');
      band.addColorStop(1, 'rgba(150,170,230,0)');
      ctx.fillStyle = band;
      ctx.fillRect(-w, -h * 0.22, w * 2, h * 0.44);
      ctx.restore();

      // Aurora on the horizon, breathing
      const breathe = 0.75 + 0.25 * Math.sin(t * 0.5);
      ctx.save();
      ctx.translate(w * (0.62 + 0.03 * Math.sin(t * 0.13)), h * 0.66);
      ctx.scale(1, 0.32);
      const ar = w * 0.55;
      const aur = ctx.createRadialGradient(0, 0, 0, 0, 0, ar);
      aur.addColorStop(0, `rgba(121,192,67,${0.55 * breathe})`);
      aur.addColorStop(0.45, `rgba(70,170,150,${0.22 * breathe})`);
      aur.addColorStop(1, 'rgba(70,170,150,0)');
      ctx.fillStyle = aur;
      ctx.fillRect(-ar, -ar, ar * 2, ar * 2);
      ctx.restore();

      // Stars turning around the pole, each with a faint trail
      const sx = -cur.x * 14;
      const sy = -cur.y * 8;
      const rot = t * ROT;
      for (const s of stars) {
        const a = s.a + rot;
        const x = pole.x + Math.cos(a) * s.r + sx;
        const y = pole.y + Math.sin(a) * s.r + sy;
        if (x < -4 || x > w + 4 || y < -4 || y > h * 0.92) continue;
        const tw = reduce ? 0.85 : 0.65 + 0.35 * Math.sin(t * s.tw + s.ph);
        const alpha = s.b * tw;
        if (s.b > 0.5 && !reduce) {
          const a0 = a - 0.025;
          ctx.strokeStyle = `rgba(214,226,255,${alpha * 0.18})`;
          ctx.lineWidth = s.size * 0.8;
          ctx.beginPath();
          ctx.arc(pole.x + sx, pole.y + sy, s.r, a0, a);
          ctx.stroke();
        }
        if (s.size > 2) {
          // the brightest stars get a soft halo
          const g = ctx.createRadialGradient(x + 1, y + 1, 0, x + 1, y + 1, 7);
          g.addColorStop(0, `rgba(220,230,255,${alpha * 0.45})`);
          g.addColorStop(1, 'rgba(220,230,255,0)');
          ctx.fillStyle = g;
          ctx.fillRect(x - 6, y - 6, 14, 14);
        }
        ctx.fillStyle = `rgba(240,244,255,${Math.min(1, alpha * 1.25)})`;
        ctx.fillRect(x, y, s.size, s.size);
      }

      // Shooting star
      if (!reduce) {
        nextMeteor -= dt * 1000;
        if (!meteor && nextMeteor <= 0) {
          meteor = { x: rand(w * 0.1, w * 0.7), y: rand(h * 0.05, h * 0.3), vx: rand(380, 560), vy: rand(120, 200), life: 0 };
        }
        if (meteor) {
          meteor.life += dt;
          meteor.x += meteor.vx * dt;
          meteor.y += meteor.vy * dt;
          const fade = Math.max(0, 1 - meteor.life / 0.8);
          const tx = meteor.x - meteor.vx * 0.18;
          const ty = meteor.y - meteor.vy * 0.18;
          const g = ctx.createLinearGradient(meteor.x, meteor.y, tx, ty);
          g.addColorStop(0, `rgba(255,255,255,${fade})`);
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.strokeStyle = g;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(meteor.x, meteor.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          if (fade <= 0) {
            meteor = null;
            nextMeteor = rand(4500, 9000);
          }
        }
      }

      // Far hill
      const fx = -cur.x * 10;
      ctx.fillStyle = '#0a1620';
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = -20; x <= w + 20; x += 8) ctx.lineTo(x + fx, farHill(x));
      ctx.lineTo(w, h);
      ctx.fill();

      // Near hill
      const nx = -cur.x * 22;
      ctx.fillStyle = '#05090d';
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = -30; x <= w + 30; x += 6) ctx.lineTo(x + nx, nearHill(x));
      ctx.lineTo(w, h);
      ctx.fill();

      // Grass along the near ridge, swaying
      ctx.strokeStyle = '#05090d';
      ctx.lineWidth = 1.2;
      for (let x = -30; x <= w + 30; x += 5) {
        const base = nearHill(x);
        const len = 6 + ((x * 7919) % 9);
        const sway = reduce ? 0 : Math.sin(t * 1.4 + x * 0.05) * 3;
        ctx.beginPath();
        ctx.moveTo(x + nx, base + 2);
        ctx.quadraticCurveTo(x + nx + sway * 0.4, base - len * 0.6, x + nx + sway, base - len);
        ctx.stroke();
      }

      // Someone at a laptop, and a telescope, on the near hill
      const px = w * 0.74;
      const s = Math.max(0.7, Math.min(1.25, h / 640));
      const gx = px + nx;
      const gy = nearHill(px) + 2;
      // laptop light on the grass and the person
      const flicker = reduce ? 1 : 0.92 + 0.08 * Math.sin(t * 7) * Math.sin(t * 2.3);
      ctx.save();
      ctx.translate(gx - 24 * s, gy - 12 * s);
      ctx.scale(1.6, 0.6);
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 48 * s);
      glow.addColorStop(0, `rgba(200,236,160,${0.3 * flicker})`);
      glow.addColorStop(0.4, `rgba(200,236,160,${0.1 * flicker})`);
      glow.addColorStop(1, 'rgba(200,236,160,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-48 * s, -48 * s, 96 * s, 96 * s);
      ctx.restore();
      ctx.fillStyle = '#020406';
      ctx.save();
      ctx.translate(gx, gy);
      ctx.scale(s, s);
      // body, sitting, facing left toward the laptop
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(-4, -16);
      ctx.quadraticCurveTo(-3, -30, 5, -32);
      ctx.quadraticCurveTo(12, -30, 11, -16);
      ctx.lineTo(16, -6);
      ctx.lineTo(16, 0);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(3, -38, 6.5, 0, Math.PI * 2); // head
      ctx.fill();
      ctx.beginPath(); // hair
      ctx.arc(3, -40, 7.2, Math.PI * 0.9, Math.PI * 2.1);
      ctx.fill();
      ctx.beginPath(); // arm reaching to the keys
      ctx.moveTo(-2, -24);
      ctx.lineTo(-14, -12);
      ctx.lineTo(-12, -10);
      ctx.lineTo(1, -20);
      ctx.fill();
      // laptop: base and the lit screen
      ctx.fillRect(-28, -9, 18, 2);
      ctx.fillStyle = `rgba(214,245,180,${0.9 * flicker})`;
      ctx.beginPath();
      ctx.moveTo(-28, -9);
      ctx.lineTo(-31, -22);
      ctx.lineTo(-29.5, -22.5);
      ctx.lineTo(-26.5, -9);
      ctx.fill();
      // telescope on its tripod, pointing up at the sky
      ctx.fillStyle = '#020406';
      ctx.strokeStyle = '#020406';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(40, -20);
      ctx.lineTo(33, 0);
      ctx.moveTo(40, -20);
      ctx.lineTo(47, 0);
      ctx.moveTo(40, -20);
      ctx.lineTo(40, 0);
      ctx.stroke();
      ctx.save();
      ctx.translate(40, -22);
      ctx.rotate(-0.85);
      ctx.fillRect(-8, -3.5, 30, 7);
      ctx.fillRect(22, -4.5, 4, 9);
      ctx.restore();
      ctx.restore();

      // Fireflies
      for (const f of flies) {
        if (!reduce) {
          f.vx += (Math.random() - 0.5) * 30 * dt;
          f.vy += (Math.random() - 0.5) * 30 * dt;
          f.vx = Math.max(-14, Math.min(14, f.vx));
          f.vy = Math.max(-9, Math.min(9, f.vy));
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          if (f.x < -10) f.x = w + 10;
          if (f.x > w + 10) f.x = -10;
          f.y = Math.max(h * 0.68, Math.min(h * 0.99, f.y));
        }
        const on = reduce ? 0.6 : Math.max(0, Math.sin(t * 1.6 + f.ph));
        if (on <= 0.02) continue;
        const x = f.x + nx * 0.6;
        const g = ctx.createRadialGradient(x, f.y, 0, x, f.y, 9);
        g.addColorStop(0, `rgba(217,249,157,${0.9 * on})`);
        g.addColorStop(0.25, `rgba(190,240,120,${0.35 * on})`);
        g.addColorStop(1, 'rgba(190,240,120,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 9, f.y - 9, 18, 18);
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      draw(dt);
    };
    if (reduce) {
      draw(0);
    } else {
      raf = requestAnimationFrame(frame);
    }
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
    };
  }, [reduce]);

  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
}
