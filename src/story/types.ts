import type { ReactNode } from 'react';
import type { Copy, Fmt, Lang } from '../i18n';
import type { YearStats } from '../stats/types';
import type { Palette, PaletteName } from '../ui/theme';

/** A quiz card can show the question, for friends to guess, or the answer. */
export type CardVariant = 'question' | 'answer';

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
  /** For a quiz rendered as a card: which side of it. */
  cardVariant?: CardVariant;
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
  /** A quiz: shared as a card, as the question or the answer. Not part of "save all cards". */
  quiz?: boolean;
  enabled: (s: YearStats) => boolean;
  render: (ctx: SlideCtx) => ReactNode;
}
