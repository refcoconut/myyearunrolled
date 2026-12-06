import type { LucideIcon } from 'lucide-react';

export function Icon({ as: C, className, strokeWidth = 2.5, label }: { as: LucideIcon; className?: string; strokeWidth?: number; label?: string }) {
  return (
    <C
      size="1em"
      strokeWidth={strokeWidth}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className={`inline-block shrink-0 align-[-0.125em] ${className ?? ''}`}
    />
  );
}
