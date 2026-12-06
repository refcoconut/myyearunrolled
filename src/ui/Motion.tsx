import { animate, motion, useReducedMotion } from 'motion/react';
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

export const StaticContext = createContext(false);

export function useNoAnim(): boolean {
  const reduce = useReducedMotion();
  const isStatic = useContext(StaticContext);
  return !!reduce || isStatic;
}

const spring = { type: 'spring' as const, stiffness: 140, damping: 18, mass: 0.9 };

export function Rise({
  children,
  delay = 0,
  y = 40,
  className,
  style,
  as = 'div',
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  style?: CSSProperties;
  as?: 'div' | 'span' | 'p';
}) {
  const reduce = useReducedMotion();
  const isStatic = useContext(StaticContext);
  const M = motion[as];
  return (
    <M
      className={className}
      style={style}
      initial={isStatic ? false : reduce ? { opacity: 0 } : { opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduce ? { duration: 0.2, delay } : { ...spring, delay }}
    >
      {children}
    </M>
  );
}

export function Pop({ children, delay = 0, rotate = -6, className, style }: { children: ReactNode; delay?: number; rotate?: number; className?: string; style?: CSSProperties }) {
  const reduce = useReducedMotion();
  const isStatic = useContext(StaticContext);
  return (
    <motion.div
      className={className}
      style={style}
      initial={isStatic ? false : reduce ? { opacity: 0 } : { opacity: 0, scale: 0.3, rotate: rotate * 3 }}
      animate={{ opacity: 1, scale: 1, rotate }}
      transition={reduce ? { duration: 0.2, delay } : { type: 'spring', stiffness: 260, damping: 14, delay }}
    >
      {children}
    </motion.div>
  );
}

export function Words({ text, delay = 0, stagger = 0.06, className, style }: { text: string; delay?: number; stagger?: number; className?: string; style?: CSSProperties }) {
  const reduce = useReducedMotion();
  const isStatic = useContext(StaticContext);
  const words = text.split(/(\s+)/);
  let i = 0;
  return (
    <span className={className} style={style}>
      {words.map((w, k) =>
        /^\s+$/.test(w) ? (
          <span key={k}>{w}</span>
        ) : (
          <motion.span
            key={k}
            style={{ display: 'inline-block' }}
            initial={isStatic ? false : reduce ? { opacity: 0 } : { opacity: 0, y: '0.6em', rotate: 4 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={reduce ? { duration: 0.15, delay } : { ...spring, delay: delay + i++ * stagger }}
          >
            {w}
          </motion.span>
        ),
      )}
    </span>
  );
}

export function Count({ to, format, delay = 0, duration = 1.6, className, style }: { to: number; format: (n: number) => string; delay?: number; duration?: number; className?: string; style?: CSSProperties }) {
  const reduce = useNoAnim();
  const [v, setV] = useState(reduce ? to : 0);
  const fmt = useRef(format);
  fmt.current = format;
  useEffect(() => {
    if (reduce) {
      setV(to);
      return;
    }
    const c = animate(0, to, { duration, delay, ease: [0.16, 1, 0.3, 1], onUpdate: (x) => setV(x) });
    return () => c.stop();
  }, [to, delay, duration, reduce]);
  return (
    <span className={`num ${className ?? ''}`} style={style}>
      {fmt.current(Math.round(v))}
    </span>
  );
}

export function GrowBar({ ratio, color, delay = 0, className, style }: { ratio: number; color: string; delay?: number; className?: string; style?: CSSProperties }) {
  const reduce = useNoAnim();
  return (
    <motion.div
      className={className}
      style={{ background: color, transformOrigin: 'var(--grow-origin, left)', ...style }}
      initial={{ scaleX: reduce ? 1 : 0 }}
      animate={{ scaleX: Math.max(0.02, ratio) }}
      transition={reduce ? { duration: 0 } : { ...spring, delay }}
    />
  );
}
