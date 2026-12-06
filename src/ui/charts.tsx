import { motion } from 'motion/react';
import { useNoAnim } from './Motion';
import { useI18n } from '../i18n';
import { dayKey, dayOfYear, daysInYear } from '../stats/time';
import type { Palette } from './theme';

export function MonthBars({
  months,
  pal,
  highlight,
  hidden = false,
  onPick,
  picked,
  height = '30cqh',
}: {
  months: number[];
  pal: Palette;
  highlight?: number | null;
  hidden?: boolean;
  onPick?: (m: number) => void;
  picked?: number | null;
  height?: string;
}) {
  const { f } = useI18n();
  const reduce = useNoAnim();
  const max = Math.max(1, ...months);
  return (
    <div className="flex w-full items-end gap-[1.2cqw]" style={{ height }}>
      {months.map((n, m) => {
        const isHi = highlight === m;
        const isPicked = picked === m;
        const body = (
          <>
            <div className="relative flex w-full flex-1 items-end">
              <motion.div
                className="w-full rounded-t-[1.6cqw]"
                style={{ background: isHi ? pal.accent : isPicked ? pal.accent2 : pal.ink, opacity: isHi || isPicked ? 1 : 0.28, transformOrigin: 'bottom', height: hidden ? '100%' : `${(n / max) * 100}%` }}
                initial={{ scaleY: reduce ? 1 : 0 }}
                animate={{ scaleY: hidden ? 0.22 : 1 }}
                transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 16, delay: hidden ? 0 : m * 0.05 }}
              />
            </div>
            <div className="mt-[1cqw] text-center text-[2.6cqw] font-bold" style={{ color: pal.ink, opacity: isHi || isPicked ? 1 : 0.7 }}>
              {f.month(m, 'short').replace('.', '')}
            </div>
          </>
        );
        return onPick ? (
          <button
            key={m}
            data-interactive
            onClick={() => onPick(m)}
            className="flex h-full flex-1 flex-col rounded-[1.6cqw] px-0 transition-transform active:scale-95"
            style={{ outline: isPicked ? `0.5cqw solid ${pal.accent2}` : 'none', outlineOffset: '0.6cqw', background: 'transparent', border: 0 }}
            aria-label={f.month(m)}
          >
            {body}
          </button>
        ) : (
          <div key={m} className="flex h-full flex-1 flex-col">
            {body}
          </div>
        );
      })}
    </div>
  );
}

export function YearCalendar({
  year,
  counts,
  max,
  pal,
  onDay,
  highlight,
  compact = false,
  cols = 3,
}: {
  year: number;
  counts: number[];
  max: number;
  pal: Palette;
  onDay?: (key: string) => void;
  highlight?: string | null;
  compact?: boolean;
  cols?: 3 | 4;
}) {
  const { f, lang } = useI18n();
  const reduce = useNoAnim();
  const level = (n: number) => (n === 0 ? 0 : Math.min(4, 1 + Math.floor((Math.sqrt(n) / Math.sqrt(Math.max(1, max))) * 3.999)));
  const opac = [0.1, 0.35, 0.55, 0.78, 1];
  const weekStart = lang === 'he' ? 0 : 1;
  return (
    <div className={`grid w-full ${cols === 4 ? 'grid-cols-4' : 'grid-cols-3'} ${compact || cols === 4 ? 'gap-x-[2.4cqw] gap-y-[2cqw]' : 'gap-x-[3cqw] gap-y-[2.4cqw]'}`} dir={lang === 'he' ? 'rtl' : 'ltr'}>
      {Array.from({ length: 12 }, (_, m) => {
        const first = new Date(Date.UTC(year, m, 1)).getUTCDay();
        const offset = (first - weekStart + 7) % 7;
        const dim = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
        return (
          <div key={m}>
            <div className="mb-[0.8cqw] text-[2.5cqw] font-bold" style={{ color: pal.ink, opacity: 0.8 }}>
              {f.month(m, 'short').replace('.', '')}
            </div>
            <div className="grid grid-cols-7 gap-[0.45cqw]">
              {Array.from({ length: offset }, (_, i) => (
                <div key={`e${i}`} />
              ))}
              {Array.from({ length: dim }, (_, d) => {
                const doy = dayOfYear(year, m, d + 1);
                const n = doy < daysInYear(year) ? counts[doy] ?? 0 : 0;
                const key = dayKey(year, m, d + 1);
                const lv = level(n);
                const isHi = highlight === key;
                const cell = (
                  <motion.div
                    className="aspect-square w-full rounded-[0.6cqw]"
                    style={{ background: isHi ? pal.accent2 : lv ? pal.accent : pal.ink, opacity: isHi ? 1 : opac[lv] }}
                    initial={reduce ? false : { scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: reduce ? 0 : 0.1 + m * 0.04 + d * 0.004, type: 'spring', stiffness: 300, damping: 20 }}
                  />
                );
                return onDay ? (
                  <button
                    key={d}
                    data-interactive
                    title={`${f.day(key)} · ${n}`}
                    onClick={() => onDay(key)}
                    className="block border-0 bg-transparent p-0"
                  >
                    {cell}
                  </button>
                ) : (
                  <div key={d}>{cell}</div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function RadialClock({ hours, pal, peak }: { hours: number[]; pal: Palette; peak: number | null }) {
  const { f } = useI18n();
  const reduce = useNoAnim();
  const max = Math.max(1, ...hours);
  const inner = 22;
  const outer = 48;
  return (
    <svg viewBox="-50 -50 100 100" className="h-full w-full overflow-visible">
      <circle r={inner - 2} fill={pal.soft} />
      {hours.map((n, h) => {
        const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
        const len = inner + ((outer - inner) * n) / max;
        const x1 = Math.cos(a) * inner;
        const y1 = Math.sin(a) * inner;
        const x2 = Math.cos(a) * len;
        const y2 = Math.sin(a) * len;
        const isPeak = h === peak;
        return (
          <motion.line
            key={h}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={isPeak ? pal.accent2 : pal.accent}
            strokeWidth={4.6}
            strokeLinecap="round"
            initial={reduce ? false : { pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: isPeak ? 1 : 0.85 }}
            transition={{ delay: reduce ? 0 : 0.2 + h * 0.035, duration: 0.6, ease: 'easeOut' }}
          />
        );
      })}
      {[0, 6, 12, 18].map((h) => {
        const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
        return (
          <text
            key={h}
            x={Math.cos(a) * (inner - 9)}
            y={Math.sin(a) * (inner - 9) + 1.6}
            textAnchor="middle"
            fontSize="4.4"
            fontWeight="700"
            fill={pal.ink}
            opacity={0.75}
          >
            {f.hour(h)}
          </text>
        );
      })}
    </svg>
  );
}

export function SplitBar({ parts, pal }: { parts: { label: string; n: number; color: string }[]; pal: Palette }) {
  const reduce = useNoAnim();
  const total = parts.reduce((s, p) => s + p.n, 0) || 1;
  const { f } = useI18n();
  return (
    <div className="w-full">
      <div className="flex h-[9cqw] w-full overflow-hidden rounded-[3cqw]" style={{ background: pal.soft }}>
        {parts.map((p, i) =>
          p.n ? (
            <motion.div
              key={p.label}
              style={{ background: p.color, width: `${(p.n / total) * 100}%` }}
              initial={reduce ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: 0.3 + i * 0.12, type: 'spring', stiffness: 120, damping: 18 }}
              className="h-full origin-[var(--grow-origin,left)]"
            />
          ) : null,
        )}
      </div>
      <div className="mt-[3cqw] grid grid-cols-2 gap-x-[4cqw] gap-y-[2cqw]">
        {parts.map((p) => (
          <div key={p.label} className="flex items-center gap-[2cqw] text-[3.6cqw]">
            <span className="inline-block h-[3.4cqw] w-[3.4cqw] shrink-0 rounded-full" style={{ background: p.color }} />
            <span className="font-semibold">{p.label}</span>
            <span className="num ms-auto opacity-75">{f.pct((p.n / total) * 100)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function YearBars({ perYear, pal, highlight }: { perYear: { year: number; n: number }[]; pal: Palette; highlight?: number }) {
  const max = Math.max(1, ...perYear.map((p) => p.n));
  const { f } = useI18n();
  const noAnim = useNoAnim();
  return (
    <div className="flex h-[34cqh] w-full items-end gap-[1.5cqw]">
      {perYear.map((p, i) => (
        <div key={p.year} className="flex h-full flex-1 flex-col items-center">
          <div className="num mb-[0.6cqw] text-[2.4cqw] font-bold opacity-80">{f.compact(p.n)}</div>
          <div className="flex w-full flex-1 items-end">
            <motion.div
              className="w-full rounded-t-[1.5cqw]"
              style={{ height: `${(p.n / max) * 100}%`, background: p.year === highlight ? pal.accent2 : pal.accent, transformOrigin: 'bottom' }}
              initial={noAnim ? false : { scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ delay: 0.2 + i * 0.06, type: 'spring', stiffness: 120, damping: 16 }}
            />
          </div>
          <div className="mt-[1cqw] text-[2.4cqw] font-bold opacity-80">’{String(p.year).slice(2)}</div>
        </div>
      ))}
    </div>
  );
}
