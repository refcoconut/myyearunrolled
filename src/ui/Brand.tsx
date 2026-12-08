import type { SimpleIcon } from 'simple-icons';

/** A brand logo from Simple Icons (CC0), sized and colored like the text around it. */
export function Brand({ icon }: { icon: SimpleIcon }) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden className="inline-block shrink-0">
      <path d={icon.path} />
    </svg>
  );
}
