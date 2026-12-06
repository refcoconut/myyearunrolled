import type { YearStats } from '../stats/types';
import type { SlideDef } from './types';
import { BASIC_SLIDES } from './slides/basics';
import { SOCIAL_SLIDES } from './slides/social';
import { EXTRA_SLIDES } from './slides/extras';

const ALL: SlideDef[] = [...BASIC_SLIDES, ...SOCIAL_SLIDES, ...EXTRA_SLIDES];

export function slidesFor(s: YearStats): SlideDef[] {
  if (s.totals.all < 10) return ALL.filter((d) => ['intro', 'total', 'bookends', 'summary'].includes(d.id) && d.enabled(s));
  return ALL.filter((d) => {
    try {
      return d.enabled(s);
    } catch {
      return false;
    }
  });
}
