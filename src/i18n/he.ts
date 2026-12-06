import type { Copy } from './en';
import type { Chronotype, PostKind } from '../stats/types';

const count = (n: number, one: string, many: string, num: string) => (n === 1 ? `${one} אחד` : `${num} ${many}`);
const countF = (n: number, one: string, many: string, num: string) => (n === 1 ? `${one} אחת` : `${num} ${many}`);

function heBookName(kind: string, title: string): { noun: string | null; name: string } {
  const bare = title.replace(/\s*\([^()]*\)\s*$/, '');
  switch (kind) {
    case 'book':
      return { noun: 'הספר', name: title };
    case 'series':
      return { noun: null, name: `כל ספרי ${title}` };
    case 'poem':
    case 'song':
      return /^שיר /.test(title) ? { noun: null, name: title } : { noun: 'השיר', name: bare };
    case 'anthem':
      return /^המנון /.test(title) ? { noun: null, name: title } : { noun: 'ההמנון', name: bare };
    case 'speech':
      return /^נאום /.test(title) ? { noun: null, name: title } : { noun: 'הנאום', name: bare };
    default:
      return { noun: null, name: title };
  }
}

export const he: Copy = {
  dir: 'rtl',
  appName: 'Unrolled',
  tagline: 'כל השנה שלך ב-X, בסטורי אחד.',
  notAffiliated: 'לא קשור ל-X Corp.',

  credit: {
    madeBy: 'נוצר על ידי',
    author: 'רפאל כהן',
    links: 'רפאל כהן ברשת',
    x: 'רפאל ב-X',
    telegram: 'טלגרם',
    bluesky: 'בלוסקיי',
    email: 'אימייל',
    coffee: 'לקנות לי קפה',
    independent: 'Unrolled הוא פרויקט עצמאי, ואין לו שום קשר ל-X או לטוויטר: החברה לא יצרה אותו, לא אישרה אותו ולא מימנה אותו. X וטוויטר הם סימנים מסחריים של X Corp.',
  },

  seo: {
    title: 'Unrolled · סיכום השנה שלך ב-X (טוויטר)',
    description: 'הופכים את הארכיון שלך מ-X (טוויטר) לסטורי מונפש של השנה: האנשים, המילים, השעות והפוסטים הכי טובים שלך. בחינם ובפרטיות: הכול רץ בדפדפן.',
    imageAlt: 'Unrolled: כל השנה שלך ב-X, בסטורי אחד.',
  },

  crash: {
    title: 'משהו נשבר אצלנו.',
    body: 'בדרך כלל רענון פותר את זה. הארכיון לא הועלה לשום מקום, אז שום דבר לא אבד.',
    reload: 'רענון',
  },

  landing: {
    title1: 'כל השנה שלך ב-X,',
    title2: 'בסטורי אחד.',
    sub: 'פותחים את ארכיון ה-X ומקבלים סיכום שנתי בסגנון Wrapped: האנשים שלך, המילים שלך והרגלי ה-2 בלילה.',
    pickFolder: 'בחירת תיקיית הארכיון',
    pickZip: 'פתיחת קובץ ה-zip',
    drop: 'או לגרור לכל מקום בעמוד את התיקייה או את ה-zip',
    dropHere: 'לשחרר כאן',
    demo: 'לנסות עם ארכיון לדוגמה',
    dev: 'טעינת ארכיון פיתוח',
    privacyTitle: 'הארכיון לא יוצא מהלשונית הזו',
    privacy: [
      'הארכיון לא עולה לשום מקום. כל החישובים קורים בדפדפן.',
      'אנחנו לא פותחים הודעות פרטיות, מייל, מספר טלפון או היסטוריית IP.',
    ],
    noTelemetry: 'בלי אנליטיקס, בלי מעקב, בלי שרתים.',
    telemetry: {
      on: 'כדי לתקן באגים אנחנו סופרים שימוש ושגיאות באופן אנונימי: בלי IP, בלי עוגיות ובלי שום דבר מהארכיון.',
      errors: 'הדפדפן ביקש לא לעקוב, אז נשלחים רק דיווחי שגיאות אנונימיים: בלי IP, בלי עוגיות ובלי שום דבר מהארכיון.',
      off: 'הסטטיסטיקה האנונימית ודיווחי השגיאות כבויים.',
      turnOff: 'לכבות',
      turnOn: 'להפעיל',
    },
    howTitle: 'איך משיגים את הארכיון',
    how: [
      'ב-X: הגדרות ← החשבון שלך ← הורדת ארכיון של הנתונים שלך.',
      'מאמתים זהות. בדרך כלל מגיע מייל עם קישור תוך יום-יומיים.',
      'פותחים כאן את ה-zip כמו שהוא, או מחלצים ובוחרים את התיקייה.',
    ],
    errors: {
      NO_TWEETS: 'לא מצאנו שם פוסטים. כדאי לבחור את תיקיית הארכיון המחולצת (זו שיש בה “Your archive.html”) או את קובץ ה-zip המקורי.',
      generic: 'משהו השתבש בקריאת הארכיון.',
    },
  },

  loading: {
    locating: 'מחפשים את הארכיון…',
    reading: 'פותחים את הקבצים…',
    parsing: 'קוראים את הפוסטים…',
    normalizing: (n) => `פורסים ${n} פוסטים…`,
    quips: [
      'סופרים כל דעה חריפה…',
      'מתירים את השרשורים…',
      'מודדים את האנרגיה של 2 בלילה…',
      'מדרגים את האנשים שלך (הם לא יידעו)…',
      'מתעלמים מההודעות הפרטיות, כמו שהבטחנו…',
      'מחפשים את מילת השנה שלך…',
    ],
  },

  common: {
    posts: (n, num) => count(n, 'פוסט', 'פוסטים', num),
    days: (n, num) => count(n, 'יום', 'ימים', num),
    likes: (n, num) => count(n, 'לייק', 'לייקים', num),
    reposts: (n, num) => count(n, 'ריטוויט', 'ריטוויטים', num),
    times: (n, num) => countF(n, 'פעם', 'פעמים', num),
    allTime: 'מאז ומעולם',
    soFar: (date) => `עד ${date}`,
    tapToContinue: 'הקשה להמשך',
    share: 'שיתוף',
    saveImage: 'שמירת תמונה',
    scrollMore: 'גוללים לעוד',
    saveAll: 'שמירת כל הכרטיסים',
    savingCards: 'שומרים כרטיסים…',
    saved: (where) => `נשמר ב-${where}`,
    explore: 'לחקור את השנה',
    replay: 'מההתחלה',
    close: 'סגירה',
    pause: 'השהיה',
    play: 'המשך',
    year: 'שנה',
    language: 'EN',
    languageName: 'English',
    languageTag: 'en',
    openOnX: 'לפתוח ב-X',
    newArchive: 'לפתוח ארכיון אחר',
    demoBadge: 'נתוני דוגמה',
    kinds: { original: 'מקוריים', reply: 'תגובות', thread: 'בשרשורים', quote: 'ציטוטים', repost: 'ריטוויטים' } as Record<PostKind, string>,
  },

  intro: {
    hello: (name) => `היי ${name}.`,
    lines: ['יאללה, בואו נפרוס את השנה שלך ב-X.', 'בואו נראה מה עשית השנה.', 'מוכנים? זה הולך להיות אישי.'],
    partial: (date) => `סופרים הכל עד ${date}.`,
    allTime: 'כל פוסט שכתבת אי פעם. קדימה.',
    start: 'הקשה כדי להתחיל',
  },

  total: {
    kicker: (year) => (year === 'all' ? 'בסך הכל פרסמת' : `ב-${year} פרסמת`),
    unit: 'פוסטים',
    up: (pct, prev) => `${pct} יותר מ-${prev}. היה לך הרבה מה להגיד.`,
    down: (pct, prev) => `${pct} פחות מ-${prev}. פחות רעש, יותר עניין.`,
    flat: (prev) => `כמעט בדיוק כמו ב-${prev}. עקביות מרשימה.`,
    perDay: (n) => `כלומר ${n} ביום, כל יום.`,
    rank1: 'השנה הכי פעילה שלך אי פעם.',
    rank: (r, of) => `המקום ה-${r} מתוך ${of} השנים שלך.`,
  },

  breakdown: {
    title: 'איך פרסמת',
    reply: (pct) => `${pct} תגובות. באת בשביל השיחה.`,
    original: (pct) => `${pct} פוסטים מקוריים. באת לשדר.`,
    repost: (pct) => `${pct} ריטוויטים. העברת הלאה את הטובים.`,
    balanced: 'קצת מהכל. איזון מושלם.',
    threads: (n) => `ועוד ${n} שרשורים, כי יש מחשבות שלא נכנסות בפוסט אחד.`,
  },

  quizMonth: {
    kicker: 'שאלת בונוס',
    q: 'באיזה חודש פרסמת הכי הרבה?',
    hint: 'בוחרים חודש',
    right: 'בול. יש פה מודעות עצמית.',
    wrong: (m) => `קרוב, אבל זה היה ${m}.`,
    reveal: (m, n) => `${m}: ${n} פוסטים`,
  },

  calendar: {
    title: 'השנה שלך, יום אחרי יום',
    allTitle: 'השנים שלך ב-X',
    active: (n, total) => `הופעת ב-${n} מתוך ${total} ימים.`,
    streak: (n) => `הרצף הכי ארוך: ${n} ימים ברצף.`,
    silence: (n, range) => `ההפסקה הכי ארוכה: ${n} ימים (${range}). מקווים שהיה כיף בחוץ.`,
    less: 'פחות',
    more: 'יותר',
  },

  busiest: {
    kicker: 'היום הכי עמוס שלך',
    count: (n) => `${n} פוסטים ביום אחד.`,
    q: 'מה קרה שם?',
  },

  clock: {
    title: 'מתי פרסמת',
    peak: (h) => `שעת השיא: ${h}`,
    weekday: (d) => `היום האהוב: ${d}`,
    lateNight: (n) => `${n} פוסטים בין 2 ל-5 לפנות בוקר. ראינו.`,
    types: {
      earlyBird: { name: 'ציפור מוקדמת', line: 'פרסמת עוד לפני שרוב האנשים מצאו את הטלפון.' },
      officeHours: { name: 'שעות משרד', line: 'השיא שלך היה בין 9 ל-5. לבוס אולי יהיו שאלות.' },
      primeTime: { name: 'פריים טיים', line: 'הערבים היו הבמה שלך.' },
      nightOwl: { name: 'ינשוף לילה', line: 'אחרי עשר בלילה הפיד נרגע. אצלך זה רק התחיל.' },
      vampire: { name: 'מועדון 3 בלילה', line: 'שינה? לא שמענו.' },
    } as Record<Chronotype, { name: string; line: string }>,
  },

  quizPeople: {
    kicker: 'שאלת בונוס',
    q: 'עם מי היו לך הכי הרבה אינטראקציות?',
    right: 'ברור. איך אפשר היה לטעות.',
    wrong: (h) => `לא, זה היה ⁦@${h}⁩.`,
  },

  people: {
    title: 'האנשים שלך',
    sub: 'תגובות, אזכורים, ריטוויטים וציטוטים, ביחד.',
    top1: (h, n) => `${n} אינטראקציות עם ⁦@${h}⁩. זו כבר קבוצת וואטסאפ.`,
    row: (r, m, rp, q) =>
      [r && `${r} תגובות`, m && `${m} אזכורים`, rp && `${rp} ריטוויטים`, q && `${q} ציטוטים`].filter(Boolean).join(' · '),
  },

  words: {
    kicker: 'מילת השנה שלך',
    used: (n) => `השתמשת בה ${n} פעמים.`,
    topTitle: 'אוצר המילים שלך',
    emojiTitle: 'האימוג׳ים שלך',
    noEmoji: 'אימוג׳ים? לא מכירים.',
    hashtags: 'ההאשטגים שלך',
  },

  twelve: {
    title: 'השנה שלך ב-12 מילים',
    sub: 'המילה שהגדירה כל חודש.',
    rising: 'חדש באוצר המילים',
  },

  volume: {
    kicker: 'כתבת',
    unit: 'מילים',
    novels: (n) => `זה בערך ${n} רומנים.`,
    pages: (n) => `זה בערך ${n} עמודים של ספר.`,
    avg: (n) => `פוסט ממוצע: ${n} תווים.`,
    longest: 'הפוסטים הכי ארוכים שלך',
    langs: (n) => `ב-${n} שפות.`,
    compare: (how, kind, title, times, num) => {
      const n = heBookName(kind, title);
      const x = kind === 'book' ? `"${n.name}"` : n.noun ? `${n.noun} "${n.name}"` : n.name;
      const of = n.noun ? `מ${n.noun} "${n.name}"` : `מ${n.name}`;
      switch (how) {
        case 'times':
          return `זה כמו לכתוב את ${x} ${times === 2 ? 'פעמיים' : `${num} פעמים`}.`;
        case 'about':
          return `זה בערך באורך של ${x}.`;
        case 'more':
          return n.noun ? `זה יותר מכל ${n.noun} "${n.name}".` : `זה יותר ${of}.`;
        case 'half':
          return `זה בערך חצי ${of}.`;
        case 'third':
          return `זה בערך שליש ${of}.`;
        case 'quarter':
          return `זה בערך רבע ${of}.`;
      }
    },
    compareNote: (bookLang) => `לפי מספר המילים בטקסט ה${bookLang === 'he' ? 'עברי' : bookLang === 'arc' ? 'ארמי' : 'אנגלי'}.`,
    bookInfo: (author, words) => (author ? `${author} · ${words} מילים` : `${words} מילים`),
  },

  media: {
    title: 'השנה שלך בתמונות',
    counts: (p, v) => `${p} תמונות ו-${v} סרטונים.`,
    none: 'שנה של טקסט בלבד. המילים הספיקו.',
    noLocal: 'התמונות נמצאות בתיקיית הארכיון. פותחים את התיקייה (לא את הדוגמה) כדי לראות אותן כאן.',
    typesTitle: 'מה העלית',
    tapHint: 'לוחצים על תמונה כדי לראות את הפוסט',
    types: {
      photo: (n, num) => countF(n, 'תמונה', 'תמונות', num),
      video: (n, num) => count(n, 'סרטון', 'סרטונים', num),
      minutes: (n, num) => (n === 1 ? 'דקת וידאו אחת' : `${num} דקות וידאו`),
      gif: (n, num) => count(n, 'גיף', 'גיפים', num),
      hosted: (n, num) => (n === 1 ? 'ספייס אחד שאירחת' : `${num} ספייסים שאירחת`),
      joined: (n, num) => (n === 1 ? 'ספייס אחד שהשתתפת בו' : `${num} ספייסים שהשתתפת בהם`),
      live: (n, num) => (n === 1 ? 'שידור חי אחד' : `${num} שידורים חיים`),
    },
    viewer: {
      label: 'צפייה בתמונה',
      open: 'לפתוח את התמונה עם הפוסט',
      count: (i, n) => `${i} / ${n}`,
      prev: 'התמונה הקודמת',
      next: 'התמונה הבאה',
    },
  },

  quizPost: {
    kicker: 'שאלת בונוס',
    q: 'איזה מהפוסטים האלה קיבל הכי הרבה לייקים?',
    right: 'נכון! לקהל שלך יש טעם.',
    wrong: 'טוויסט בעלילה.',
  },

  reach: {
    kicker: 'האהבה שקיבלת',
    likes: 'לייקים על הפוסטים שלך',
    reposts: 'ריטוויטים',
    top: 'הפוסטים הכי אהובים שלך',
    note: 'נכון ליום שבו נוצר הארכיון.',
    median: (n) => `פוסט טיפוסי שלך קיבל ${n} לייקים.`,
  },

  likes: {
    kicker: 'חילקת',
    unit: 'לייקים',
    ratio: (r) => `${r} לייקים על כל פוסט שכתבת.`,
    generous: 'נדיבות אמיתית. הפיד מודה לך.',
    selective: 'בררנות. לייק ממך שווה משהו.',
    words: 'רוב מה שאהבת היה על',
    approx: '≈ לפי מועד כתיבת הפוסטים שאהבת. הארכיון לא שומר מתי עשית לייק.',
  },

  devices: {
    title: 'מאיפה פרסמת',
    names: { iphone: 'אייפון', android: 'אנדרואיד', ipad: 'אייפד', web: 'ווב ומחשב', other: 'אפליקציות אחרות' } as Record<string, string>,
    line: (pct, name) => `${pct} מ${name}.`,
  },

  links: {
    kicker: 'הקישורים ששיתפת',
    unit: (n) => (n === 1 ? 'קישור' : 'קישורים'),
    line: (posts, sites) => `ב-${posts} פוסטים, מ-${sites} אתרים שונים.`,
    mostly: (cat) => `בעיקר ${cat}.`,
    topSites: 'לאן הם הובילו',
    topUrl: (times) => `הקישור ששיתפת הכי הרבה · ${times}`,
    cats: { video: 'סרטונים', audio: 'פודקאסטים ומוזיקה', news: 'חדשות', social: 'רשתות חברתיות', reference: 'ידע ומידע', tech: 'טק', shopping: 'קניות', other: 'אתרים אחרים' } as Record<string, string>,
  },

  sensitive: {
    title: 'רגע לפני שמתחילים.',
    body: 'שמנו לב שבארכיון יש פוסטים מה-7 באוקטובר. ניתן לדלג על השבוע הראשון של המלחמה - במידה וזה רגיש מדי. הימים האלה ימשיכו להיספר במספרים הכלליים, אבל פוסטים, תמונות, מילים וקישורים מהם לא יוצגו.',
    skip: 'לדלג על הימים האלה',
    show: 'להציג הכל',
    later: 'אפשר לשנות את הבחירה בכל רגע במסך ״לחקור את השנה״.',
    toggle: 'דילוג על 7–14 באוקטובר 2023',
    daySkipped: 'בחרת לדלג על היום הזה, ולכן הפוסטים ממנו לא מוצגים.',
  },

  hashtags: {
    kicker: 'ההאשטאגים שלך',
    top: 'ההאשטאג מספר 1 שלך',
    used: (uses, kinds) => `${uses} האשטאגים בסך הכל, ${kinds} שונים.`,
    few: (uses) => `האשטאגים? כמעט לא. רק ${uses} השנה.`,
    fewAll: (uses) => `האשטאגים? כמעט לא. רק ${uses} מאז ומעולם.`,
    rest: 'ושאר הרשימה',
  },

  insights: {
    title: 'מה עובד אצלך',
    sub: 'לפי הלייקים שהפוסטים שלך קיבלו.',
    bestWindow: (from, to, x) => `פוסטים בין ${from} ל-${to} קיבלו פי ${x} לייקים.`,
    mediaUp: (x) => `פוסטים עם תמונה או וידאו קיבלו פי ${x} לייקים.`,
    mediaDown: 'דווקא פוסטים בלי מדיה הצליחו יותר.',
    length: {
      short: (x) => `קצר וקולע מנצח: פוסטים של עד 80 תווים קיבלו פי ${x} לייקים.`,
      medium: (x) => `נקודת המתיקות שלך: 80–180 תווים, פי ${x} לייקים.`,
      long: (x) => `אצלך ארוך זה טוב: פוסטים של 180+ תווים קיבלו פי ${x} לייקים.`,
    },
    bestWeekday: (d, x) => `פוסטים ב${d} קיבלו פי ${x} לייקים.`,
    tip: 'להשתמש או לא, זו כבר החלטה שלך. אנחנו Wrapped, לא מאמן אישי.',
  },

  grok: {
    kicker: 'שיחות עם Grok',
    count: 'שאלות ששאלת',
    up: (pct) => `${pct} יותר מבשנה שעברה. הסקרנות בעלייה.`,
    down: (pct) => `${pct} פחות מבשנה שעברה.`,
    peak: (m) => `הכי הרבה סקרנות ב${m}.`,
  },

  searches: {
    kicker: 'חיפושים שמורים',
    title: (n, num) => (n === 1 ? 'שמרת חיפוש אחד השנה' : `שמרת ${num} חיפושים השנה`),
    allTitle: 'כל החיפושים ששמרת',
    earlier: 'נשמרו קודם',
    note: 'X שומרת רק חיפושים ששמרת, לא את כל היסטוריית החיפושים.',
  },

  notes: {
    kicker: 'הערות קהילה',
    written: 'הערות שכתבת',
    rated: 'הערות שדירגת',
    helpful: (pct) => `${pct} מהן מצאת מועילות.`,
    line: 'בודקים עובדות בפיד, הערה אחרי הערה.',
  },

  defense: {
    kicker: 'מערכת ההגנה של הדמות הראשית',
    blocks: 'חשבונות חסומים',
    mutes: 'מושתקים',
    note: 'מאז ומעולם. הארכיון לא מספר מתי, ואנחנו לא נשאל.',
    network: (followers, following, mutuals) => `${followers} עוקבים · ${following} נעקבים · ${mutuals} הדדיים`,
  },

  thenNow: {
    title: (a, b) => `${a} מול ${b}`,
    posts: 'פוסטים',
    replyShare: 'תגובות',
    peakHour: 'שעת שיא',
    topPerson: 'מספר 1',
    word: 'מילת השנה',
    persona: 'פרסונה',
    likes: 'לייקים שנתת',
  },

  bookends: {
    first: 'הפוסט הראשון שלך השנה',
    last: 'והאחרון (בינתיים)',
    firstAll: 'איפה שהכל התחיל',
  },

  persona: {
    kicker: 'הפרסונה שלך ב-X',
    drum: 'תופים…',
    axes: {
      R: 'שיחה', P: 'שידור', C: 'יצירה', A: 'הגברה', N: 'לילה', D: 'יום', S: 'יציבות', B: 'פרצים',
    } as Record<string, string>,
    types: {
      RCNS: { name: 'משמרת לילה', line: 'נכנסת למשמרת כשכולם הלכו לישון, והשיחה לא נעצרה לילה אחרי לילה.' },
      RCNB: { name: 'מועדון הוויכוחים של 2 בלילה', line: 'שקט של כמה ימים, ואז מגיעות 2 בלילה ופתאום יש לך הרבה מה להגיד.' },
      RCDS: { name: 'כיכר העיר', line: 'תמיד שם, תמיד עם תגובה. בעצם, היית אזור התגובות.' },
      RCDB: { name: 'פלאש מוב', line: 'כשמשהו קרה, הגעת בכל הכוח. ואז נעלמת.' },
      RANS: { name: 'נבחרת ההייפ של חצות', line: 'תגובות, ריטוויטים ואנרגיות טובות. הלילה היה שייך לפיד שלך.' },
      RANB: { name: 'הקבוצה של אחרי חצות', line: 'לילות סוערים של תגובות וריטוויטים לכל מה שהחבר׳ה כתבו.' },
      RADS: { name: 'שכנות טובה', line: 'יציבות, פרגון והגברה של אחרים. ה-mutual שכולם אוהבים.' },
      RADB: { name: 'הגל ביציע', line: 'כשהפיד התחמם, התחממת איתו. ואז חזרת לשקט.' },
      PCNS: { name: 'תוכנית הלילה', line: 'חומר מקורי, כל לילה, כמו שעון.' },
      PCNB: { name: 'המניפסט של 3 בלילה', line: 'שתיקות ארוכות, ואז פרץ לילי של מחשבות בלי פילטר.' },
      PCDS: { name: 'הטור הקבוע', line: 'עקביות, מקוריות ולוח זמנים. בעצם היה לך טור.' },
      PCDB: { name: 'דסק החדשות', line: 'שקט עד שזה היה חשוב, ואז עלית לשידור.' },
      PANS: { name: 'רדיו לילה', line: 'השמעת את הכי טובים של הפיד עד השעות הקטנות.' },
      PANB: { name: 'האפטר-פארטי', line: 'כשהלילה התחמם, העברת הלאה כל מה ששווה לראות.' },
      PADS: { name: 'הגלריה', line: 'זרם קבוע של הדברים הכי טובים, בבחירה אישית שלך.' },
      PADB: { name: 'מכונת ההייפ', line: 'מאפס למאה ריטוויטים בכל פעם שמשהו בער.' },
    } as Record<string, { name: string; line: string }>,
  },

  summary: {
    title: (y) => (y === 'all' ? 'ה-X שלי, מאז ומעולם' : `ה-${y} שלי ב-X`),
    posts: 'פוסטים',
    people: 'האנשים שלי',
    words: 'המילים שלי',
    peak: 'שעת שיא',
    persona: 'פרסונה',
    emoji: 'אימוג׳י',
    streak: 'רצף',
    footer: 'unrolled · נוצר בדפדפן שלי',
    otherYear: 'לפרוס שנה אחרת',
  },

  explore: {
    title: 'חקירה',
    overview: 'סקירה',
    calendarHint: 'הקשה על יום מציגה את מה שפרסמת בו.',
    wordsHint: 'הקשה על מילה מציגה כל פוסט שבו היא מופיעה.',
    dayTitle: (d) => `פוסטים מ-${d}`,
    wordTitle: (w) => `פוסטים עם “${w}”`,
    none: 'אין כאן כלום.',
    loading: 'טוענים…',
    timezone: 'אזור זמן',
    backToStory: 'חזרה לסטורי',
    hours: 'לפי שעה',
    months: 'לפי חודש',
    perYear: 'פוסטים בכל שנה',
    replies: 'תגובות',
    mentions: 'אזכורים',
    mutuals: 'הדדיים',
    searches: 'חיפושים שמורים',
  },
};
