import type { Chronotype, PostKind } from '../stats/types';
import { X_ARCHIVE_URL } from '../remind/reminder';

type BookHow = 'times' | 'about' | 'more' | 'half' | 'third' | 'quarter';
type BookKind = 'book' | 'series' | 'text' | 'speech' | 'document' | 'scripture' | 'prayer' | 'poem' | 'anthem' | 'song';
type BookLang = 'he' | 'en' | 'arc';

function enBookName(kind: BookKind, title: string): string {
  const lowerThe = (t: string) => t.replace(/^The /, 'the ');
  switch (kind) {
    case 'book':
    case 'poem':
    case 'song':
    case 'anthem':
      return `“${title}”`;
    case 'series':
      return `the whole ${title} series`;
    case 'document':
      return /^the /i.test(title) ? lowerThe(title) : `the ${title}`;
    case 'speech':
      if (/['’]s /.test(title)) return title;
      if (/\b(address|speech)$/i.test(title)) return `the ${title.replace(/ Speech$/, ' speech')}`;
      return `the “${title}” speech`;
    default:
      return lowerThe(title);
  }
}
const plural = (n: number, one: string, many: string, num: string) => `${num} ${n === 1 ? one : many}`;

export const en = {
  dir: 'ltr' as 'ltr' | 'rtl',
  appName: 'Unrolled',
  tagline: 'Your year on X, unrolled.',
  notAffiliated: 'Not affiliated with X Corp.',

  credit: {
    madeBy: 'Made by',
    author: 'Refael Cohen',
    links: 'Refael Cohen elsewhere',
    x: 'Refael on X',
    telegram: 'Telegram',
    bluesky: 'Bluesky',
    email: 'Email',
    coffee: 'Buy me a coffee',
    independent: 'Unrolled is an independent project and has no connection to X or Twitter: X Corp. did not make, endorse or sponsor it. X and Twitter are trademarks of X Corp.',
  },

  seo: {
    title: (year: number) => `Unrolled · Your X (Twitter) ${year} year in review`,
    description: 'Turn your X (Twitter) archive into an animated story of your year: your people, words, hours and best posts. Free and private: it all runs in your browser.',
    imageAlt: 'Unrolled: your year on X, unrolled.',
  },

  guide: {
    title: 'How to download your X (Twitter) archive',
    description: 'Step by step: request your X (Twitter) data archive, download the .zip, and turn it into a story of your year. On a computer or a phone.',
    intro: 'X keeps a full copy of your account: every post, like and follower. You can download it as a .zip file in a few steps, and then open it in Unrolled to see your year.',
    stepsTitle: 'Step by step',
    steps: [
      { title: 'Open the settings on X', body: 'On x.com, click More (⋯) in the side menu, then Settings and privacy. In the app, open the menu from your profile picture and choose Settings and privacy.' },
      { title: 'Find the archive', body: 'Choose Your account, then Download an archive of your data.' },
      { title: 'Confirm it’s you', body: 'Enter your password. X may also send a code to your email or phone.' },
      { title: 'Request the archive', body: 'Click Request archive. X starts preparing it.' },
      { title: 'Wait for the email', body: 'It usually takes a day or two, sometimes a few days. X emails you and sends a notification when it’s ready.' },
      { title: 'Download the .zip', body: 'Go back to the same screen and click Download archive. You get a .zip file, often a big one, because it includes your photos and videos.' },
      { title: 'Open it in Unrolled', body: 'Open the .zip as it is, or unzip it and choose the folder. It is read inside your browser and never uploaded.' },
    ],
    cta: 'Open my archive',
    tipsTitle: 'Good to know',
    tips: [
      { q: 'No email yet?', a: 'Check your spam folder, and make sure the email address on your X account is confirmed. You can also go back to Download an archive of your data and see whether it’s ready.' },
      { q: 'What’s inside the archive?', a: 'Your posts, likes, followers, settings, photos and videos, and also your direct messages. Unrolled reads what the story needs (posts, likes, followers and the like) and never opens your direct messages.' },
      { q: 'The file is huge', a: 'That’s the photos and videos. You don’t need to delete anything: open the .zip as it is.' },
    ],
    home: 'Unrolled home',
  },

  remind: {
    button: 'Remind me when it’s ready',
    heroAsk: 'No archive yet?',
    heroAction: 'Remind me when it’s ready',
    guideLink: 'Set a reminder for when it’s ready',
    title: 'A reminder to come back',
    lead: 'X usually takes a day or two to prepare your archive. Choose when to be reminded, and add it to your calendar.',
    slots: { morning: 'Morning', noon: 'Noon', evening: 'Evening', custom: 'Other time' },
    slotsLabel: 'When to remind you',
    tomorrow: 'Tomorrow',
    dayAfter: 'Day after tomorrow',
    customLabel: 'Date and time',
    past: 'Choose a time in the future.',
    soon: 'That’s less than a day away. X may not be done by then.',
    ics: 'Apple Calendar, Outlook',
    icsHint: 'For Apple Calendar or Outlook, open the file that downloads.',
    icsHintIOS: 'If Safari asks about the file, choose to view it, then add the event to Calendar.',
    openInSafari: 'This browser can’t add a calendar file. Open this page in Safari, or use Google Calendar.',
    google: 'Google Calendar',
    privacy: 'The reminder goes straight into your calendar. Nothing is sent to us.',
    event: {
      title: 'Your X archive should be ready',
      details: `Download it from X, then open it in Unrolled to see your year.\n\nDownload your archive: ${X_ARCHIVE_URL}`,
    },
  },

  incomplete: {
    partial: 'X marked this archive as partial, so some numbers may be lower than they really are.',
    missing: (parts: string) => `Part of your archive is missing or couldn’t be read (${parts}), so those numbers may be lower than they really are.`,
    parts: {
      posts: 'posts',
      likes: 'likes',
      profile: 'profile',
      network: 'followers',
      blocks: 'blocks and mutes',
      grok: 'Grok chats',
      notes: 'Community Notes',
      searches: 'saved searches',
      spaces: 'Spaces',
    },
  },

  crash: {
    title: 'Something broke on our side.',
    body: 'Reloading usually fixes it. Your archive was never uploaded, so nothing is lost.',
    reload: 'Reload',
  },

  landing: {
    title1: 'Your year on X,',
    title2: 'unrolled.',
    sub: 'Open your X archive and get a Wrapped-style story of your year: your people, your words, your 2AM habits.',
    pickFolder: 'Choose archive folder',
    pickZip: 'Open the .zip',
    drop: 'or drop the folder or .zip anywhere on this page',
    dropHere: 'Drop it like it’s hot',
    demo: 'Try it with a sample archive',
    dev: 'Load dev archive',
    privacyTitle: 'Your archive never leaves this tab',
    privacy: [
      'Your archive is never uploaded. All the math happens in your browser.',
      'We never open your DMs, phone number or IP history, and never use your email address.',
    ],
    noTelemetry: 'No analytics, no tracking, no servers.',
    telemetry: {
      on: 'To fix bugs we count anonymous usage and errors: no IP, no cookies, nothing from your archive.',
      errors: 'Your browser asks not to be tracked, so we only send anonymous error reports: no IP, no cookies, nothing from your archive.',
      off: 'Anonymous usage stats and error reports are off.',
      turnOff: 'Turn off',
      turnOn: 'Turn on',
    },
    howTitle: 'Getting your archive',
    how: [
      'On X: Settings → Your account → Download an archive of your data.',
      'Confirm it’s you. X usually emails a download link within a day or two.',
      'Open the .zip here as-is, or unzip it and choose the folder.',
    ],
    eyebrow: (year: number) => `X (Twitter) year in review · ${year}`,
    discoverTitle: 'What’s in your year',
    discover: [
      { title: 'Your people', body: 'The people you talked with most: replies, mentions, reposts and quotes, combined.' },
      { title: 'Your words', body: 'Your word of the year, a word for every month, and your hashtags.' },
      { title: 'Your hours', body: 'When you post, your busiest day, and the whole year on one calendar.' },
      { title: 'Your best posts', body: 'The posts that got the most likes, and how much love you handed out.' },
      { title: 'Your X personality', body: 'One of 16 types, based on how you post.' },
      { title: 'Quizzes and share cards', body: 'Guess before you see the answer, then save any slide as an image for your story.' },
    ],
    guideLink: 'The full step-by-step guide',
    faqTitle: 'Questions',
    faq: [
      { q: 'Is my archive uploaded anywhere?', a: 'No. Unrolled reads your archive inside this browser tab. Nothing from it is uploaded, and it never opens your direct messages.' },
      { q: 'How do I get my X archive?', a: 'On X: Settings → Your account → Download an archive of your data. X prepares it and emails you a link, usually within a day or two, sometimes a few days.', guide: true },
      { q: 'Is it free? Do I need to sign up?', a: 'It’s free, with no sign-up. You don’t sign in to X here either: you just open the archive file X sent you.' },
      { q: 'Does it work on a phone?', a: 'Yes, in any modern browser. On a phone, choose the .zip file X sent you. Very large archives open faster on a computer.' },
      { q: 'Which years can I see?', a: 'Every year in your archive. You start with the latest one, and you can switch to another year or see all of it.' },
      { q: 'What do I get at the end?', a: 'An animated story of your year, cards you can save and share, and a dashboard to explore your days and your words.' },
      { q: 'Is Unrolled related to X or Twitter?', a: 'No. It’s an independent project: X Corp. did not make, endorse or sponsor it.' },
    ] as { q: string; a: string; guide?: boolean }[],
    errors: {
      NO_TWEETS: 'Couldn’t find any posts in there. Choose the unzipped archive folder (the one with “Your archive.html”) or the original .zip.',
      EMPTY: 'Your archive opened, but there are no posts in it yet.',
      generic: 'Something went wrong while reading the archive.',
      updated: 'The site was updated just now, so the page reloaded. Please choose your archive again.',
    },
  },

  loading: {
    locating: 'Finding your archive…',
    reading: 'Opening the files…',
    parsing: 'Reading your posts…',
    normalizing: (n: string) => `Unrolling ${n} posts…`,
    quips: [
      'Counting every hot take…',
      'Untangling your threads…',
      'Measuring your 2AM energy…',
      'Ranking your people (they’ll never know)…',
      'Ignoring your DMs, as promised…',
      'Looking for your word of the year…',
    ],
  },

  common: {
    posts: (n: number, num: string) => plural(n, 'post', 'posts', num),
    days: (n: number, num: string) => plural(n, 'day', 'days', num),
    likes: (n: number, num: string) => plural(n, 'like', 'likes', num),
    reposts: (n: number, num: string) => plural(n, 'repost', 'reposts', num),
    times: (n: number, num: string) => plural(n, 'time', 'times', num),
    allTime: 'All time',
    soFar: (date: string) => `through ${date}`,
    tapToContinue: 'Tap to continue',
    share: 'Share',
    guess: 'What’s your guess?',
    scrollMore: 'Scroll for more',
    saveAll: 'Save all cards',
    savingCards: 'Saving cards…',
    saved: (where: string) => `Saved to ${where}`,
    explore: 'Explore your year',
    replay: 'Watch again',
    close: 'Close',
    pause: 'Pause',
    play: 'Play',
    year: 'Year',
    language: 'HE',
    languageName: 'עברית',
    languageTag: 'he',
    openOnX: 'Open on X',
    newArchive: 'Open another archive',
    demoBadge: 'Sample data',
    kinds: { original: 'Originals', reply: 'Replies', thread: 'Thread posts', quote: 'Quotes', repost: 'Reposts' } as Record<PostKind, string>,
  },

  share: {
    site: {
      button: 'Share Unrolled',
      title: 'Share Unrolled',
      lead: 'Know someone who would love this? Send it their way.',
      text: 'Check out Unrolled: your year on X (Twitter) as a Wrapped-style story. Free, and your archive never leaves your browser.',
      subject: 'Your year on X, unrolled',
    },
    card: {
      title: 'Share this card',
      text: (year: number | 'all') => (year === 'all' ? 'All my years on X, unrolled. See yours:' : `My ${year} on X, unrolled. See yours:`),
      subject: (year: number | 'all') => (year === 'all' ? 'All my years on X, unrolled' : `My ${year} on X, unrolled`),
      questionText: (year: number | 'all') => (year === 'all' ? 'Guess: a pop quiz about my years on X. Make your own here:' : `Guess: a pop quiz from my ${year} on X. Make your own here:`),
      variants: { label: 'What to share', question: 'The question', answer: 'The answer' },
      preparing: 'Preparing the image…',
      failed: 'The image could not be made. Try again.',
      imageAlt: 'The card you are sharing',
      shareImage: 'Share image',
      download: 'Download',
      copyImage: 'Copy image',
      imageCopied: 'Image copied',
      hintPhone: 'To post the card itself, use Share image. The buttons below post a text and a link.',
      hintComputer: 'Picking a network also copies the image: paste it into your post (Ctrl+V, or Cmd+V on a Mac).',
      hintNoCopy: 'Networks take only text and a link from a website: download the image and attach it to your post.',
    },
    more: 'More apps',
    copyLink: 'Copy link',
    linkCopied: 'Link copied',
    postTo: 'Post to',
    on: (network: string) => `Share on ${network}`,
    networks: { x: 'X', whatsapp: 'WhatsApp', telegram: 'Telegram', facebook: 'Facebook', threads: 'Threads', bluesky: 'Bluesky', reddit: 'Reddit', email: 'Email' },
  },

  intro: {
    hello: (name: string) => `Hey ${name}.`,
    lines: ['Your year on X, unrolled.', 'Let’s see what you were up to.', 'Ready? This is going to be personal.'],
    partial: (date: string) => `Counting everything through ${date}.`,
    allTime: 'Every post you ever made. Let’s go.',
    start: 'Tap to start',
  },

  total: {
    kicker: (year: string) => (year === 'all' ? 'All in all, you posted' : `In ${year} you posted`),
    unit: 'times',
    up: (pct: string, prev: string) => `${pct} more than ${prev}. You had a lot to say.`,
    down: (pct: string, prev: string) => `${pct} less than ${prev}. Less noise, more signal.`,
    flat: (prev: string) => `Almost exactly like ${prev}. Remarkably consistent.`,
    // The year is still running: compared with the same dates last year.
    upSoFar: (pct: string, prev: string) => `${pct} more than ${prev} by this date. You had a lot to say.`,
    downSoFar: (pct: string, prev: string) => `${pct} less than ${prev} by this date. Less noise, more signal.`,
    flatSoFar: (prev: string) => `Almost exactly like ${prev} by this date. Remarkably consistent.`,
    perDay: (n: string) => `That’s ${n} a day, every day.`,
    rank1: 'Your most active year ever.',
    rank: (r: string, of: string) => `Your #${r} most active year out of ${of}.`,
  },

  breakdown: {
    title: 'How you posted',
    reply: (pct: string) => `${pct} replies. You’re here for the conversation.`,
    original: (pct: string) => `${pct} original posts. You came to broadcast.`,
    repost: (pct: string) => `${pct} reposts. Curator energy.`,
    balanced: 'A bit of everything. Perfectly balanced.',
    threads: (n: string) => `Plus ${n} threads, because some thoughts don’t fit in one post.`,
  },

  quizMonth: {
    kicker: 'Pop quiz',
    q: 'Which month did you post the most?',
    shareQ: 'Which month did I post the most?',
    hint: 'Tap a month',
    right: 'Nailed it. You know yourself.',
    wrong: (m: string) => `Close, but it was ${m}.`,
    reveal: (m: string, n: string) => `${m}: ${n} posts`,
  },

  calendar: {
    title: 'Your year, day by day',
    allTitle: 'Your years on X',
    active: (n: string, total: string) => `You showed up on ${n} of ${total} days.`,
    streak: (n: string) => `Longest streak: ${n} days in a row.`,
    silence: (n: string, range: string) => `Longest break: ${n} days (${range}). Touching grass, hopefully.`,
    less: 'Less',
    more: 'More',
  },

  busiest: {
    kicker: 'Your busiest day',
    count: (n: string) => `${n} posts in a single day.`,
    q: 'What was going on?',
  },

  clock: {
    title: 'When you post',
    peak: (h: string) => `Peak hour: ${h}`,
    weekday: (d: string) => `Favorite day: ${d}`,
    lateNight: (n: string) => `${n} posts between 2 and 5 AM. We saw that.`,
    types: {
      earlyBird: { name: 'Early Bird', line: 'Posting before most people find their phone.' },
      officeHours: { name: 'Office Hours', line: 'Busiest from 9 to 5. Your boss may have questions.' },
      primeTime: { name: 'Prime Time', line: 'Evenings were your stage.' },
      nightOwl: { name: 'Night Owl', line: 'The timeline gets quiet after 10. You don’t.' },
      vampire: { name: '3AM Club', line: 'Sleep? Never heard of it.' },
    } as Record<Chronotype, { name: string; line: string }>,
  },

  quizPeople: {
    kicker: 'Pop quiz',
    q: 'Who did you interact with the most?',
    shareQ: 'Who did I interact with the most?',
    right: 'Obviously. Of course you knew.',
    wrong: (h: string) => `Nope, it was @${h}.`,
    answer: (h: string) => `It was @${h}.`,
  },

  people: {
    title: 'Your people',
    sub: 'Replies, mentions, reposts and quotes, combined.',
    top1: (h: string, n: string) => `You and @${h}: ${n} interactions. That’s basically a group chat.`,
    row: (r: number, m: number, rp: number, q: number) =>
      [r && `${r} replies`, m && `${m} mentions`, rp && `${rp} reposts`, q && `${q} quotes`].filter(Boolean).join(' · '),
  },

  words: {
    kicker: 'Your word of the year',
    used: (n: string) => `You used it ${n} times.`,
    topTitle: 'Your vocabulary',
    emojiTitle: 'Your emoji',
    noEmoji: 'Emoji? Never heard of them.',
    hashtags: 'Your hashtags',
  },

  twelve: {
    title: 'Your year in 12 words',
    sub: 'The word that defined each month.',
    rising: 'New in your vocabulary',
  },

  volume: {
    kicker: 'You wrote',
    unit: 'words',
    novels: (n: string) => `That’s about ${n} novels’ worth.`,
    pages: (n: string) => `That’s about ${n} pages of a book.`,
    avg: (n: string) => `Average post: ${n} characters.`,
    longest: 'Your longest posts',
    langs: (n: string) => `In ${n} languages.`,
    compare: (how: BookHow, kind: BookKind, title: string, times: number, num: string): string => {
      const x = enBookName(kind, title);
      const quoted = x.startsWith('“');
      switch (how) {
        case 'times':
          return `That’s like writing ${x} ${times === 2 ? 'twice' : `${num} times`}.`;
        case 'about':
          return `That’s about as long as ${x}.`;
        case 'more':
          return `That’s more than ${quoted ? `all of ${x}` : x}.`;
        case 'half':
          return `That’s about half of ${x}.`;
        case 'third':
          return `That’s about a third of ${x}.`;
        case 'quarter':
          return `That’s about a quarter of ${x}.`;
      }
    },
    compareNote: (bookLang: BookLang): string => `Counting the words of the ${bookLang === 'he' ? 'Hebrew' : bookLang === 'arc' ? 'Aramaic' : 'English'} text.`,
    bookInfo: (author: string, words: string): string => (author ? `${author} · ${words} words` : `${words} words`),
  },

  media: {
    title: 'Your year in pictures',
    counts: (p: string, v: string) => `${p} photos and ${v} videos.`,
    none: 'A text-only year. Words were enough.',
    noLocal: 'Your photos stay in the archive folder; open the folder (not the demo) to see them here.',
    typesTitle: 'What you posted',
    tapHint: 'Tap a photo to see its post',
    types: {
      photo: (n: number, num: string) => plural(n, 'photo', 'photos', num),
      video: (n: number, num: string) => plural(n, 'video', 'videos', num),
      minutes: (n: number, num: string) => plural(n, 'minute of video', 'minutes of video', num),
      gif: (n: number, num: string) => plural(n, 'GIF', 'GIFs', num),
      hosted: (n: number, num: string) => plural(n, 'Space hosted', 'Spaces hosted', num),
      joined: (n: number, num: string) => plural(n, 'Space joined', 'Spaces joined', num),
      live: (n: number, num: string) => plural(n, 'live broadcast', 'live broadcasts', num),
    },
    viewer: {
      label: 'Photo viewer',
      open: 'Open this photo with its post',
      count: (i: string, n: string) => `${i} / ${n}`,
      prev: 'Previous photo',
      next: 'Next photo',
    },
  },

  quizPost: {
    kicker: 'Pop quiz',
    q: 'Which of these got the most likes?',
    shareQ: 'Which of my posts got the most likes?',
    right: 'Correct! Your audience has taste.',
    wrong: 'Plot twist.',
  },

  reach: {
    kicker: 'The love you got',
    likes: 'likes on your posts',
    reposts: 'reposts',
    top: 'Your most-liked posts',
    note: 'Counts as of the day your archive was created.',
    median: (n: string) => `A typical post of yours got ${n} likes.`,
  },

  likes: {
    kicker: 'You handed out',
    unit: 'likes',
    ratio: (r: string) => `${r} likes for every post you wrote.`,
    generous: 'Generous. The timeline thanks you.',
    selective: 'Selective. A like from you means something.',
    words: 'Most of the stuff you liked was about',
    approx: '≈ Dated by when the liked posts were written; the archive doesn’t record when you liked them.',
  },

  devices: {
    title: 'Where you posted from',
    names: { iphone: 'iPhone', android: 'Android', ipad: 'iPad', web: 'Web & desktop', other: 'Other apps' } as Record<string, string>,
    line: (pct: string, name: string) => `${pct} from ${name}.`,
  },

  links: {
    kicker: 'Links you shared',
    unit: (n: number): string => (n === 1 ? 'link' : 'links'),
    line: (posts: string, sites: string) => `In ${posts} posts, from ${sites} different sites.`,
    mostly: (cat: string) => `Mostly ${cat}.`,
    topSites: 'Where they led',
    topUrl: (times: string) => `The link you shared most · ${times}`,
    cats: { video: 'videos', audio: 'podcasts & music', news: 'news', social: 'social media', reference: 'reference', tech: 'tech', shopping: 'shopping', other: 'other sites' } as Record<string, string>,
  },

  sensitive: {
    title: 'Before we start.',
    body: 'We noticed your archive has posts from October 7. You can skip the first week of the war, if it’s too sensitive. Those days still count in the overall numbers, but no posts, photos, words or links from them will be shown.',
    skip: 'Skip those days',
    show: 'Show everything',
    later: 'You can change this anytime in “Explore your year”.',
    toggle: 'Skip Oct 7–14, 2023',
    daySkipped: 'You chose to skip this day, so its posts aren’t shown.',
  },

  hashtags: {
    kicker: 'Your hashtags',
    top: 'Your #1 hashtag',
    used: (uses: string, kinds: string) => `${uses} hashtags in all, ${kinds} different ones.`,
    few: (uses: string) => `Hashtags? Barely. Just ${uses} this year.`,
    fewAll: (uses: string) => `Hashtags? Barely. Just ${uses}, ever.`,
    rest: 'The rest of the list',
  },

  insights: {
    title: 'What works for you',
    sub: 'Based on the likes your own posts got.',
    bestWindow: (from: string, to: string, x: string) => `Posts between ${from} and ${to} got ${x}× the likes.`,
    mediaUp: (x: string) => `Posts with a photo or video got ${x}× the likes.`,
    mediaDown: 'Plain text actually did better than posts with media.',
    length: {
      short: (x: string) => `Short and punchy wins: posts under 80 characters got ${x}× the likes.`,
      medium: (x: string) => `Your sweet spot is 80–180 characters: ${x}× the likes.`,
      long: (x: string) => `Longer is better for you: 180+ character posts got ${x}× the likes.`,
    },
    bestWeekday: (d: string, x: string) => `Posts on ${d} got ${x}× the likes.`,
    tip: 'Use it. Or don’t. We’re a Wrapped, not a coach.',
  },

  grok: {
    kicker: 'You & Grok',
    count: 'questions asked',
    up: (pct: string) => `${pct} more than last year. Curiosity: up.`,
    down: (pct: string) => `${pct} less than last year.`,
    upSoFar: (pct: string) => `${pct} more than last year by this date. Curiosity: up.`,
    downSoFar: (pct: string) => `${pct} less than last year by this date.`,
    peak: (m: string) => `Most curious in ${m}.`,
  },

  searches: {
    kicker: 'Saved searches',
    title: (n: number, num: string) => (n === 1 ? 'You saved a search this year' : `You saved ${num} searches this year`),
    allTitle: 'Every search you saved',
    earlier: 'Saved before',
    note: 'X keeps the searches you saved, not your full search history.',
  },

  notes: {
    kicker: 'Community Notes',
    written: 'notes written',
    rated: 'notes rated',
    helpful: (pct: string) => `You found ${pct} of them helpful.`,
    line: 'Fact-checking the timeline, one note at a time.',
  },

  defense: {
    kicker: 'Main Character Defense System',
    blocks: 'accounts blocked',
    mutes: 'muted',
    note: 'All time. The archive doesn’t say when, and we won’t ask.',
    network: (followers: string, following: string, mutuals: string) => `${followers} followers · ${following} following · ${mutuals} mutuals`,
  },

  thenNow: {
    title: (a: string, b: string) => `${a} you vs ${b} you`,
    posts: 'Posts',
    replyShare: 'Replies',
    peakHour: 'Peak hour',
    topPerson: 'Your #1',
    word: 'Word of the year',
    persona: 'Persona',
    likes: 'Likes given',
    sameDates: (date: string) => `Counts run from 1 January to ${date} in both years.`,
  },

  bookends: {
    first: 'Your first post of the year',
    last: 'And your latest',
    firstAll: 'Where it all started',
  },

  persona: {
    kicker: 'Your X personality',
    drum: 'Drumroll…',
    axes: {
      R: 'Replier', P: 'Poster', C: 'Creator', A: 'Amplifier', N: 'Night', D: 'Day', S: 'Steady', B: 'Bursty',
    } as Record<string, string>,
    types: {
      RCNS: { name: 'The Night Shift', line: 'You clocked in after dark and kept the conversation going, night after night.' },
      RCNB: { name: 'The 2AM Debate Club', line: 'Quiet for days, then 2AM hits and you have notes. Many notes.' },
      RCDS: { name: 'The Town Square', line: 'Always around, always replying. You basically were the comment section.' },
      RCDB: { name: 'The Flash Mob', line: 'When something happened, you showed up in force. Then vanished.' },
      RANS: { name: 'The Midnight Hype Squad', line: 'Replies, reposts and good vibes. The night belonged to your feed.' },
      RANB: { name: 'The After-Hours Group Chat', line: 'Bursty nights of replying to and boosting everything your people said.' },
      RADS: { name: 'The Good Neighbor', line: 'Steady, supportive, always boosting others. Everyone’s favorite mutual.' },
      RADB: { name: 'The Crowd Wave', line: 'When the timeline got loud, you got louder. Then back to lurking.' },
      PCNS: { name: 'The Late Night Show', line: 'Original material, every night, like clockwork.' },
      PCNB: { name: 'The 3AM Manifesto', line: 'Long silences, then a midnight burst of pure, unfiltered you.' },
      PCDS: { name: 'The Columnist', line: 'Consistent, original, on schedule. You basically had a column.' },
      PCDB: { name: 'The Breaking News Desk', line: 'Silent until it mattered, then you went live.' },
      PANS: { name: 'The Night Radio', line: 'Spinning the best of the timeline into the small hours.' },
      PANB: { name: 'The Afterparty', line: 'When the night got going, you passed along everything worth seeing.' },
      PADS: { name: 'The Gallery', line: 'A steady stream of the best stuff, hand-picked by you.' },
      PADB: { name: 'The Hype Machine', line: 'Zero to a hundred reposts whenever something was trending.' },
    } as Record<string, { name: string; line: string }>,
  },

  summary: {
    title: (y: string) => (y === 'all' ? 'My X, all time' : `My ${y} on X`),
    posts: 'Posts',
    people: 'My people',
    words: 'My words',
    peak: 'Peak hour',
    persona: 'Persona',
    emoji: 'Emoji',
    streak: 'Streak',
    footer: 'unrolled · made in my browser',
    otherYear: 'Unroll another year',
  },

  explore: {
    title: 'Explore',
    overview: 'Overview',
    calendarHint: 'Tap a day to read what you posted.',
    wordsHint: 'Tap a word to see every post that used it.',
    dayTitle: (d: string) => `Posts on ${d}`,
    wordTitle: (w: string) => `Posts with “${w}”`,
    none: 'Nothing here.',
    loading: 'Loading…',
    timezone: 'Time zone',
    backToStory: 'Back to the story',
    hours: 'By hour',
    months: 'By month',
    perYear: 'Posts per year',
    replies: 'replies',
    mentions: 'mentions',
    mutuals: 'Mutuals',
    searches: 'Saved searches',
  },
};

export type Copy = typeof en;
