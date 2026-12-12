import { motion, useReducedMotion } from 'motion/react';
import type { Research } from '../content';
import { Sprite, WALKER_SIZE } from './PixelWalker';
import { EASE } from './ui';

/**
 * The research timeline as a path: finished stages in green, the walker marching in place
 * on the current stage, the rest on a plain hairline. Vertical on phones.
 */
export function StageTrack({ stages, current, compact = false }: { stages: Research['stages']; current: number; compact?: boolean }) {
  const reduce = useReducedMotion();
  const n = stages.length;
  const pct = (i: number) => (n === 1 ? 50 : (i / (n - 1)) * 100);
  const at = Math.max(0, Math.min(current, n - 1));

  return (
    <div>
      {/* Desktop: horizontal */}
      <div className="hidden md:block">
        <div className="relative mx-[6%]" style={{ height: WALKER_SIZE + 14 }}>
          <div className="hairline absolute inset-x-0 bottom-[6px]" />
          <motion.div
            className="absolute bottom-[6px] left-0 h-[3px]"
            style={{ background: 'var(--accent)', translateY: 1 }}
            initial={reduce ? false : { width: 0 }}
            whileInView={{ width: `${pct(at)}%` }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 1.4, ease: EASE }}
          />
          {stages.map((s, i) => (
            <span
              key={s.name}
              className="absolute bottom-[3px] h-[9px] w-[9px] -translate-x-1/2"
              style={{ left: `${pct(i)}%`, background: i < at ? 'var(--accent)' : i === at ? 'var(--paper)' : 'var(--ink)', border: `1.5px solid ${i <= at ? 'transparent' : 'var(--line-strong)'}` }}
            />
          ))}
          <motion.div
            className="absolute -translate-x-1/2"
            style={{ bottom: 12 }}
            initial={reduce ? false : { left: '0%' }}
            whileInView={{ left: `${pct(at)}%` }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 1.4, ease: EASE }}
          >
            <Sprite />
          </motion.div>
        </div>
        <ol className="relative mx-[6%] mt-4" style={{ height: compact ? 44 : 64 }}>
          {stages.map((s, i) => (
            <li key={s.name} className="absolute w-[150px] -translate-x-1/2 text-center" style={{ left: `${pct(i)}%` }}>
              <p className="text-[15px] font-bold" style={{ fontFamily: 'var(--font-display)', color: i <= at ? 'var(--paper)' : 'var(--muted)' }}>
                {s.name}
              </p>
              {!compact && <p className="mt-1 text-[13px] leading-snug" style={{ color: 'var(--muted)' }}>{s.detail}</p>}
            </li>
          ))}
        </ol>
      </div>

      {/* Phone: vertical */}
      <ol className="md:hidden">
        {stages.map((s, i) => (
          <li key={s.name} className="grid grid-cols-[48px_minmax(0,1fr)] items-center gap-4 py-2">
            <span className="flex h-12 items-center justify-center">
              {i === at ? (
                <Sprite />
              ) : (
                <span className="h-[9px] w-[9px]" style={{ background: i < at ? 'var(--accent)' : 'transparent', border: i < at ? 'none' : '1.5px solid var(--line-strong)' }} />
              )}
            </span>
            <span>
              <span className="block font-bold" style={{ fontFamily: 'var(--font-display)', color: i <= at ? 'var(--paper)' : 'var(--muted)' }}>
                {s.name}
              </span>
              {!compact && <span className="block text-[14px]" style={{ color: 'var(--muted)' }}>{s.detail}</span>}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
