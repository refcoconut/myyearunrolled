import type { ReactNode } from 'react';
import type { Copy, Fmt, Lang } from '../i18n';
import type { PostLite, YearStats } from '../stats/types';
import type { Palette, PaletteName } from '../ui/theme';

/** A quiz card can show the question, for friends to guess, or the answer. */
export type CardVariant = 'question' | 'answer';

/** What a shared card shows: for a quiz, which side; for a slide that lists posts, which post leads. */
export interface CardChoice {
  variant?: CardVariant;
  /** The id of the post to put first. Left out, the list keeps its order. */
  post?: string;
}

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
  /** For a card from a slide that lists posts: the id of the post to put first. */
  cardPost?: string;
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
  /** A slide that lists posts: the list, so its card can lead with any one of them. */
  posts?: (s: YearStats) => PostLite[];
  enabled: (s: YearStats) => boolean;
  render: (ctx: SlideCtx) => ReactNode;
}
