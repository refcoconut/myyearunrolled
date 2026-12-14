import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { StaticContext } from '../../ui/Motion';
import { Icon } from '../../ui/Icon';

export function Slide({ children, center = false, className, style }: { children: ReactNode; center?: boolean; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      let bottom = 0;
      for (const c of Array.from(el.children) as HTMLElement[]) {
        if (getComputedStyle(c).position === 'absolute') continue;
        bottom = Math.max(bottom, c.offsetTop + c.offsetHeight);
      }
      const need = bottom + (parseFloat(getComputedStyle(el).paddingBottom) || 0) / 2;
      const s = need > el.clientHeight + 1 ? Math.max(0.7, el.clientHeight / need) : 1;
      setScale((prev) => (Math.abs(prev - s) > 0.005 ? s : prev));
    };
    measure();
    const timers = [120, 500, 1200, 2600].map((ms) => window.setTimeout(measure, ms));
    document.fonts?.ready.then(measure).catch(() => undefined);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      timers.forEach(clearTimeout);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`absolute inset-0 flex flex-col px-[7cqw] pb-[7cqh] pt-[12cqh] ${center ? 'items-center justify-center text-center' : ''} ${className ?? ''}`}
      style={{ ...style, ...(scale < 1 ? { transform: `scale(${scale})`, transformOrigin: 'top center' } : null) }}
    >
      {children}
    </div>
  );
}

/** The list with the post `id` moved to the top, for a card that leads with it; unchanged without one. */
export function leadWith<T extends { id: string }>(posts: T[], id?: string): T[] {
  const i = id ? posts.findIndex((p) => p.id === id) : -1;
  return i > 0 ? [posts[i], ...posts.slice(0, i), ...posts.slice(i + 1)] : posts;
}

const FADE: CSSProperties = {
  maskImage: 'linear-gradient(to bottom, #000 calc(100% - 7cqh), transparent)',
  WebkitMaskImage: 'linear-gradient(to bottom, #000 calc(100% - 7cqh), transparent)',
};

export const ReadingContext = createContext<() => void>(() => {});

export const OverlayContext = createContext<{ host: HTMLElement | null; setOpen: (open: boolean) => void }>({ host: null, setOpen: () => {} });

export function Scroll({ children, className, hint }: { children: ReactNode; className?: string; hint?: string }) {
  const onRead = useContext(ReadingContext);
  const isStatic = useContext(StaticContext);
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || isStatic) return;
    const check = () => setMore(el.scrollTop + el.clientHeight < el.scrollHeight - 4);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    for (const c of Array.from(el.children)) ro.observe(c);
    const timers = [400, 1500, 3000].map((ms) => window.setTimeout(check, ms));
    return () => {
      ro.disconnect();
      timers.forEach(clearTimeout);
    };
  }, [isStatic, children]);

  return (
    <div className={`relative flex min-h-0 flex-1 flex-col ${className ?? ''}`}>
      <div
        ref={ref}
        data-scroll
        onScroll={(e) => {
          const el = e.currentTarget;
          setMore(el.scrollTop + el.clientHeight < el.scrollHeight - 4);
          if (el.scrollTop > 2 && !scrolled) {
            setScrolled(true);
            onRead();
          }
        }}
        className={`scrollbar-none min-h-0 flex-1 ${isStatic ? 'overflow-hidden' : 'overflow-y-auto overscroll-contain'}`}
        style={more || isStatic ? FADE : undefined}
      >
        {children}
      </div>
      {more && !scrolled && !isStatic && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center gap-[1cqw] text-[3.2cqw] font-bold opacity-80">
          <span className="animate-bounce">
            <Icon as={ChevronDown} />
          </span>
          {hint}
        </div>
      )}
    </div>
  );
}

export function fit(text: string, max: number, width = 86, k = 0.62, min = 0): string {
  const len = Math.max(1, [...text].length);
  return `${Math.max(min, Math.min(max, width / (len * k))).toFixed(2)}cqw`;
}

export function Chip({ children, bg, color, className }: { children: ReactNode; bg: string; color: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-[1cqw] rounded-full px-[3cqw] py-[1.1cqw] text-[3.6cqw] font-bold ${className ?? ''}`} style={{ background: bg, color }}>
      {children}
    </span>
  );
}

export function Small({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={`text-[3cqw] leading-snug opacity-70 ${className ?? ''}`}>{children}</p>;
}

export function signedPct(pct: number, fmt: (x: number) => string): string {
  const s = fmt(Math.abs(pct));
  return pct >= 0 ? `+${s}` : `−${s}`;
}

export function firstName(display: string, handle: string): string {
  const clean = display.replace(/[\p{Extended_Pictographic}‍️|•·]/gu, ' ').trim();
  const first = clean.split(/\s+/)[0];
  return first && first.length >= 2 ? first : `@${handle}`;
}
