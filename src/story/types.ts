import type { ReactNode } from 'react';
import type { Copy, Fmt, Lang } from '../i18n';
import type { YearStats } from '../stats/types';
import type { Palette, PaletteName } from '../ui/theme';

export interface SlideCtx {
  s: YearStats;
  t: Copy;
  f: Fmt;
  lang: Lang;
  pal: Palette;
  answered: boolean;
  answer: () => void;
  seed: string;
  isCard: boolean;
  actions?: SummaryActions;
}

export interface SummaryActions {
  share: () => void;
  saveAll: () => void;
  explore: () => void;
  replay: () => void;
  pickYear: (y: number | 'all') => void;
  busy: string | null;
}

export interface SlideDef {
  id: string;
  palette: PaletteName;
  duration: number;
  interactive?: boolean;
  card?: boolean;
  enabled: (s: YearStats) => boolean;
  render: (ctx: SlideCtx) => ReactNode;
}
