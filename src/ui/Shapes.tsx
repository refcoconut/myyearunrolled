import { motion } from 'motion/react';
import { useNoAnim } from './Motion';
import type { Palette } from './theme';

type Kind = 'circle' | 'star' | 'blob' | 'pill' | 'arch' | 'flower';

const PATHS: Record<Kind, string> = {
  circle: 'M50 0a50 50 0 1 1 0 100a50 50 0 1 1 0-100Z',
  star: 'M50 0l11 29 30-9-17 26 26 17-31 4 2 31-21-23-21 23 2-31-31-4 26-17-17-26 30 9Z',
  blob: 'M73 8c16 9 27 27 25 46s-13 38-31 44-41 2-55-12S-3 52 6 34 31 4 46 2s18-3 27 6Z',
  pill: 'M25 20h50a25 25 0 0 1 0 50H25a25 25 0 0 1 0-50Z',
  arch: 'M10 100V50a40 40 0 0 1 80 0v50H70V50a20 20 0 0 0-40 0v50Z',
  flower:
    'M50 10a15 15 0 0 1 15 15 15 15 0 0 1 20 5 15 15 0 0 1-5 20 15 15 0 0 1 5 20 15 15 0 0 1-20 5 15 15 0 0 1-15 15 15 15 0 0 1-15-15 15 15 0 0 1-20-5 15 15 0 0 1 5-20 15 15 0 0 1-5-20 15 15 0 0 1 20-5A15 15 0 0 1 50 10Z',
};

const KINDS: Kind[] = ['circle', 'star', 'blob', 'pill', 'arch', 'flower'];

function rand(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

interface ShapeConf {
  kind: Kind;
  x: number;
  y: number;
  size: number;
  rotate: number;
  color: 'accent' | 'accent2' | 'soft';
}

export function shapeLayout(seed: number): ShapeConf[] {
  const r = rand(seed + 7);
  const left = r() > 0.5;
  const spots: [number, number, number][] = [
    [left ? -6 + r() * 10 : 96 + r() * 10, -4 + r() * 8, 16 + r() * 12],
    [left ? 98 + r() * 8 : -8 + r() * 8, 6 + r() * 10, 10 + r() * 10],
    [left ? 88 + r() * 16 : -4 + r() * 16, 96 + r() * 8, 42 + r() * 16],
    [left ? -8 + r() * 10 : 98 + r() * 10, 84 + r() * 10, 14 + r() * 10],
  ];
  return spots.map(([x, y, size], i) => ({
    kind: KINDS[Math.floor(r() * KINDS.length)],
    x,
    y,
    size,
    rotate: Math.round(r() * 360),
    color: i === 0 ? 'accent' : i === 2 ? 'accent2' : r() > 0.5 ? 'accent2' : 'soft',
  }));
}

export function ShapeField({ seed, pal, dim = false }: { seed: number; pal: Palette; dim?: boolean }) {
  const reduce = useNoAnim();
  const layout = shapeLayout(seed);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {layout.map((s, i) => (
        <motion.div
          key={i}
          className="absolute"
          style={{ width: '1%', aspectRatio: '1', left: 0, top: 0 }}
          initial={false}
          animate={{
            left: `${s.x}%`,
            top: `${s.y}%`,
            width: `${s.size}%`,
            rotate: s.rotate,
            opacity: dim ? 0.35 : 0.95,
          }}
          transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 40, damping: 14, mass: 1.2 }}
        >
          <motion.svg
            viewBox="0 0 100 100"
            className="h-full w-full"
            style={{ translate: '-50% -50%' }}
            animate={reduce ? {} : { rotate: [0, i % 2 ? 12 : -12, 0], scale: [1, 1.06, 1] }}
            transition={{ duration: 9 + i * 2, repeat: Infinity, ease: 'easeInOut' }}
          >
            <motion.path
              d={PATHS[s.kind]}
              initial={false}
              animate={{ fill: s.color === 'soft' ? pal.soft : pal[s.color] }}
              transition={{ duration: 0.6 }}
            />
          </motion.svg>
        </motion.div>
      ))}
    </div>
  );
}

export function Sticker({ kind = 'star', color, size, children, className }: { kind?: Kind; color: string; size: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={`relative grid place-items-center ${className ?? ''}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
        <path d={PATHS[kind]} fill={color} />
      </svg>
      <div className="relative">{children}</div>
    </div>
  );
}
