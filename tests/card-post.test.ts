import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { normalize } from '../src/worker/normalize';
import { computeYear } from '../src/stats/compute';
import { makeFmt } from '../src/i18n';
import { en } from '../src/i18n/en';
import { slidesFor } from '../src/story/registry';
import { leadWith } from '../src/story/slides/kit';
import { cardName } from '../src/share/renderCard';
import { StaticContext } from '../src/ui/Motion';
import { PALETTES } from '../src/ui/theme';
import type { SlideDef } from '../src/story/types';
import { rawArchive, tweet } from './helpers';

const TZ = 'UTC';

// Five posts on one day, so the busiest day, the longest posts and the most liked all list several.
const words = (n: number, tag: string) => `${tag} ` + Array.from({ length: n }, (_, i) => `word${i}`).join(' ');
const posts = [
  tweet({ at: '2026-03-03T08:00:00Z', text: words(40, 'alpha'), likes: 50 }),
  tweet({ at: '2026-03-03T09:00:00Z', text: words(30, 'bravo'), likes: 40 }),
  tweet({ at: '2026-03-03T10:00:00Z', text: words(20, 'charlie'), likes: 30 }),
  tweet({ at: '2026-03-03T11:00:00Z', text: words(10, 'delta'), likes: 20 }),
  tweet({ at: '2026-03-03T12:00:00Z', text: words(5, 'echo'), likes: 10 }),
  ...Array.from({ length: 12 }, (_, i) => tweet({ at: `2026-04-${String(i + 1).padStart(2, '0')}T08:00:00Z`, text: words(8, `day${i}`) })),
];
const stats = computeYear(normalize(rawArchive(posts)), 2026, TZ);
const slides = slidesFor(stats);
const def = (id: string) => slides.find((d) => d.id === id) as SlideDef;

function render(d: SlideDef, cardPost?: string) {
  return renderToStaticMarkup(
    createElement(
      StaticContext.Provider,
      { value: true },
      d.render({ s: stats, t: en, f: makeFmt('en', TZ), lang: 'en', pal: PALETTES[d.palette], answered: true, answer: () => {}, seed: 'x', isCard: true, cardPost }),
    ),
  );
}

describe('leading a card with a chosen post', () => {
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];

  it('moves the chosen post to the top and keeps the rest in order', () => {
    expect(leadWith(list, 'c').map((p) => p.id)).toEqual(['c', 'a', 'b', 'd']);
    expect(leadWith(list, 'd').map((p) => p.id)).toEqual(['d', 'a', 'b', 'c']);
  });

  it('leaves the list as it is for the first post, no post or a post not in it', () => {
    expect(leadWith(list, 'a')).toBe(list);
    expect(leadWith(list)).toBe(list);
    expect(leadWith(list, 'zz')).toBe(list);
  });

  it('offers the list on the slides that show several posts, and only there', () => {
    expect(def('busiest').posts?.(stats).length).toBe(5);
    expect(def('volume').posts?.(stats)).toBe(stats.words.longest);
    expect(def('reach').posts?.(stats)).toBe(stats.reach.top);
    expect(stats.words.longest.length).toBeGreaterThan(1);
    expect(stats.reach.top.length).toBeGreaterThan(1);
    expect(slides.filter((d) => d.posts).map((d) => d.id)).toEqual(['busiest', 'volume', 'reach']);
  });

  it('draws the chosen post first on the card, and the default card is unchanged', () => {
    for (const id of ['busiest', 'volume', 'reach']) {
      const d = def(id);
      const list = d.posts!(stats);
      const third = list[2];
      const order = (html: string) => list.map((p) => html.indexOf(p.text.slice(0, 12))).filter((i) => i >= 0);
      const plain = render(d);
      expect(render(d, list[0].id)).toBe(plain);
      const before = order(plain);
      expect(before).toEqual([...before].sort((a, b) => a - b));
      const chosen = render(d, third.id);
      const at = (p: { text: string }) => chosen.indexOf(p.text.slice(0, 12));
      expect(at(third)).toBeGreaterThan(-1);
      expect(at(third)).toBeLessThan(at(list[0]));
      expect(at(list[0])).toBeLessThan(at(list[1]));
    }
  });

  it('names a card that leads with a later post by its place in the list', () => {
    const d = def('volume');
    const list = d.posts!(stats);
    expect(cardName(d, stats)).toBe('unrolled-2026-volume.png');
    expect(cardName(d, stats, undefined, { post: list[0].id })).toBe('unrolled-2026-volume.png');
    expect(cardName(d, stats, undefined, { post: list[2].id })).toBe('unrolled-2026-volume-post3.png');
    expect(cardName(d, stats, 4, { post: list[1].id })).toBe('unrolled-2026-05-volume-post2.png');
    expect(cardName(def('summary'), stats, undefined, { post: list[1].id })).toBe('unrolled-2026-summary.png');
  });
});
