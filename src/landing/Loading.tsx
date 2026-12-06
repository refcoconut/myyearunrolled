import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { PALETTES } from '../ui/theme';
import { ShapeField } from '../ui/Shapes';
import type { LoadProgress } from '../worker/client';

export function Loading({ progress }: { progress: LoadProgress | null }) {
  const { t, f } = useI18n();
  const pal = PALETTES.electric;
  const [q, setQ] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setQ((x) => x + 1), 1700);
    return () => clearInterval(id);
  }, []);
  const stage = progress?.stage ?? 'locating';
  const label =
    stage === 'normalizing' && progress?.posts ? t.loading.normalizing(f.n(progress.posts)) : stage === 'locating' ? t.loading.locating : stage === 'reading' ? t.loading.reading : t.loading.parsing;
  const pct = Math.round((progress?.ratio ?? 0.02) * 100);
  const quip = t.loading.quips[q % t.loading.quips.length];
  return (
    <div className="frame relative grid h-[100dvh] place-items-center overflow-hidden px-8 text-center" style={{ background: pal.bg, color: pal.ink }}>
      <ShapeField seed={q} pal={pal} />
      <div className="grain" />
      <div className="relative z-10">
        <div className="display num text-[clamp(96px,26vw,220px)]" style={{ color: pal.accent }}>
          {f.n(pct)}
          <span className="text-[0.4em]">%</span>
        </div>
        <div className="mt-2 text-2xl font-black">{label}</div>
        <div className="mt-4 h-8 text-lg font-medium opacity-85">
          <AnimatePresence mode="wait">
            <motion.div key={quip} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
              {quip}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
