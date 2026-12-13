import type { Counted } from './types';

const HE = `של את על זה זו זאת לא כן גם מה מי אני אתה את הוא היא אנחנו אתם אתן הם הן יש אין כל עם אם או כי רק עוד כמו
אבל אז פה שם כאן היה הייתה היו להיות יהיה תהיה יהיו שלי שלך שלו שלה שלנו שלכם שלהם שלהן אותו אותה אותם אותן אותי אותך אותנו
לי לך לו לה לנו לכם להם להן בו בה בי בך בנו בהם בהן ממש מאוד כבר איך למה מתי איפה כמה הזה הזאת הזו האלה אלה אלו ככה כך
עכשיו היום אחרי לפני בין תחת אצל אל מן עד אחד אחת שני שתי שלוש יותר פחות הכי בלי צריך צריכה צריכים אפשר רוצה רוצים יודע
יודעת יודעים חושב חושבת חושבים נראה אולי בטח סתם באמת ממה שזה שלא שהוא שהיא שאני שאתה שאת שהם זהו נו וואו אה אוקיי לגבי
בגלל למרות כדי כאשר ואז וגם ולא וזה ויש ואין ומה וכל ועוד אך הרבה קצת הנה שוב תמיד אף אחר אחרת אחרים אחרות דבר דברים משהו
מישהו כלום עצמו עצמי עצמה איזה איזו אילו כזה כזאת כאלה האם הייתי היית היינו אהיה לעשות עושה עושים עשה עשיתי אמר אומר אומרת
אמרתי לכל בכל שכל מכל כשאני כשהוא כשזה שגם שיש שאין שאם שכן שרק שעוד ואני והוא והיא ואתה ואת והם אותה עליו עליה עליהם עליי
עלינו אליו אליה אליהם אליי ממנו ממני ממך ממנה מהם לפי תוך דרך מול נגד יחד ביחד די מאז כאילו בעצם פשוט לגמרי בדיוק כנראה אבל
זאת מהזה בזה לזה כזו היא הוא הם כן לא טוב רע גדול קטן הזמן זמן פעם פעמים יום שנה שנים אנשים איש ממש כן יאללה אחי חח חחח
חחחח חחחחח לול אז מה שם יכול יכולה יכולים יכולות עדיין היתה עניין אדם סוף לראות לדעת לומר להגיד רואה רואים
אומרים אמרו נכון ברור כמובן אגב בכלל כלל הרי אמנם אלא לכן כלומר משום שום כמעט מספיק מבין מבינה הבנתי תראו תראה רגע למשל
מגיע מגיעה הולך הולכת הולכים בא באה לך תגיד תגידו שאלה תשובה מקרה סיבה בסדר כזו כאלו מישהי אחד אחת שלושה ארבע חמש מאה אלף
מיליון שאתם שאנחנו אחרי לפחות יחסית נגיד דווקא איתו איתה איתי איתך איתם בשביל עליך אלי אצלי אצלך שלכן כולם כולן כולו כולה
וואי וואו ואו וואלה יו אוי מיד המון ככל מתוך מעל מאחורי ליד בתוך פעמיים אפילו ממש מאד יותר שאין`;

const EN = `the a an and or but if then so to of in on at by for with from up down out over under again further once here there
when where why how all any both each few more most other some such no nor not only own same than too very can will just
should now i me my myself we our ours ourselves you your yours yourself yourselves he him his himself she her hers herself it
its itself they them their theirs themselves what which who whom this that these those am is are was were be been being have
has had having do does did doing would could ought i'm you're he's she's it's we're they're i've you've we've they've i'd
you'd he'd she'd we'd they'd i'll you'll he'll she'll we'll they'll isn't aren't wasn't weren't hasn't haven't hadn't doesn't
don't didn't won't wouldn't shan't shouldn't can't cannot couldn't mustn't let's that's who's what's here's there's when's
where's why's how's about against between into through during before after above below off also get got like just really
one two know think dont im its yes yeah lol lmao omg via amp rt http https www com co ok okay gonna wanna gotta still even
much many well way going make made say said see new time people thing things today day year years lot actually maybe sure need want back right good great`;

const STOP = new Set([...HE.split(/\s+/), ...EN.split(/\s+/)].filter(Boolean));

const HEB = /[֐-׿]/;

const URL_RE = /https?:\/\/\S+|\b[\w-]+(?:\.[\w-]+)+\/\S*|\b[\w-]+\.(?:com|co\.il|org\.il|org|net|io|ly|me|tv|il|be|app|dev|ai)\b/gi;
const MENTION_RE = /@[A-Za-z0-9_]{1,20}/g; // 15 on X; 20 also covers the sample's impossible handles
const HASHTAG_RE = /#[\p{L}\p{N}_]+/gu;
const TOKEN_RE = /[\p{L}][\p{L}\p{M}'’"״׳-]*[\p{L}\p{M}]|[\p{L}]/gu;

export function isStopword(w: string): boolean {
  return STOP.has(w);
}

export function tokenize(text: string, extraStop?: Set<string>): string[] {
  const clean = text.replace(URL_RE, ' ').replace(MENTION_RE, ' ').replace(HASHTAG_RE, ' ');
  const out: string[] = [];
  for (const m of clean.matchAll(TOKEN_RE)) {
    // Phones type ’ for ', so fold it before the stopword check ("don’t" is "don't").
    const w = m[0].toLowerCase().replace(/’/g, "'").replace(/^['"-]+|['"״׳-]+$/g, '');
    if (!w) continue;
    const heb = HEB.test(w);
    if (heb ? w.length < 2 : w.length < 3) continue;
    if (/^(.)\1+$/.test(w)) continue;
    if (/^ח+[חה]*$/.test(w)) continue;
    if (STOP.has(w) || extraStop?.has(w)) continue;
    out.push(w);
  }
  return out;
}

export function countWords(texts: Iterable<string>, extraStop?: Set<string>): Map<string, number> {
  const map = new Map<string, number>();
  for (const t of texts) for (const w of tokenize(t, extraStop)) map.set(w, (map.get(w) ?? 0) + 1);
  return foldHebrewPrefixes(map);
}

const FOLD_PREFIX = /^[והבש]/;

/** Whether `token` is `word` with one or two Hebrew prefix letters (ו ה ב ש), the same folding the counts use. */
export function isPrefixed(token: string, word: string): boolean {
  if (token.length <= word.length || !token.endsWith(word) || !HEB.test(word)) return false;
  return /^[והבש]{1,2}$/.test(token.slice(0, token.length - word.length));
}

export function prefixMapping(counts: Map<string, number>): Map<string, string | null> {
  const mapping = new Map<string, string | null>();
  for (const [w, n] of counts) {
    if (!HEB.test(w) || !FOLD_PREFIX.test(w) || w.startsWith('וו')) continue;
    let root = w.slice(1);
    if (FOLD_PREFIX.test(root) && root.length >= 4 && !counts.has(root) && (counts.get(root.slice(1)) ?? 0) >= n) root = root.slice(1);
    if (root.length < 2) continue;
    if (STOP.has(root)) {
      mapping.set(w, null);
      continue;
    }
    if (root.length >= 3 && (counts.get(root) ?? 0) >= Math.max(2, n)) mapping.set(w, root);
  }
  return mapping;
}

export function applyMapping(counts: Map<string, number>, mapping: Map<string, string | null>): Map<string, number> {
  const out = new Map<string, number>();
  for (const [w, n] of counts) {
    const target = mapping.has(w) ? mapping.get(w) : w;
    if (target === null || target === undefined) continue;
    out.set(target, (out.get(target) ?? 0) + n);
  }
  return out;
}

export function foldHebrewPrefixes(map: Map<string, number>): Map<string, number> {
  return applyMapping(map, prefixMapping(map));
}

export function topN<T extends string>(map: Map<T, number>, n: number, min = 1): Counted<T>[] {
  return [...map.entries()]
    .filter(([, c]) => c >= min)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, n)
    .map(([key, c]) => ({ key, n: c }));
}

export function wordCount(text: string): number {
  let n = 0;
  for (const chunk of text.replace(URL_RE, ' ').split(/\s+/)) if (/[\p{L}\p{N}]/u.test(chunk)) n++;
  return n;
}

const PICTO = /\p{Extended_Pictographic}/u;
const NOT_EMOJI = new Set(['©', '®', '™', '‼', '⁉', '↔', '↕']);
let segmenter: Intl.Segmenter | null = null;

export function emojisOf(text: string): string[] {
  if (!PICTO.test(text)) return [];
  segmenter ??= new Intl.Segmenter('en', { granularity: 'grapheme' });
  const out: string[] = [];
  for (const { segment } of segmenter.segment(text)) {
    if (!PICTO.test(segment)) continue;
    const base = segment.replace(/[\u{1F3FB}-\u{1F3FF}️]/gu, '');
    if (!base || NOT_EMOJI.has(base)) continue;
    out.push(base);
  }
  return out;
}
