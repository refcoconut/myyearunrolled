export type SiteCat = 'video' | 'audio' | 'news' | 'social' | 'reference' | 'tech' | 'shopping' | 'other';

export const SITE_CATS: SiteCat[] = ['video', 'audio', 'news', 'social', 'reference', 'tech', 'shopping', 'other'];

type Row = [string, string, string | null, SiteCat];

const ROWS: Row[] = [
  ['youtube.com', 'YouTube', null, 'video'],
  ['vimeo.com', 'Vimeo', null, 'video'],
  ['twitch.tv', 'Twitch', null, 'video'],
  ['tiktok.com', 'TikTok', null, 'video'],
  ['dailymotion.com', 'Dailymotion', null, 'video'],
  ['netflix.com', 'Netflix', null, 'video'],
  ['spotify.com', 'Spotify', null, 'audio'],
  ['spotify.link', 'Spotify', null, 'audio'],
  ['podcasts.apple.com', 'Apple Podcasts', null, 'audio'],
  ['music.apple.com', 'Apple Music', null, 'audio'],
  ['pod.link', 'Pod.link', null, 'audio'],
  ['castbox.fm', 'Castbox', null, 'audio'],
  ['soundcloud.com', 'SoundCloud', null, 'audio'],
  ['anchor.fm', 'Anchor', null, 'audio'],
  ['overcast.fm', 'Overcast', null, 'audio'],
  ['pca.st', 'Pocket Casts', null, 'audio'],
  ['podcasts.google.com', 'Google Podcasts', null, 'audio'],
  ['podbean.com', 'Podbean', null, 'audio'],
  ['buzzsprout.com', 'Buzzsprout', null, 'audio'],
  ['simplecast.com', 'Simplecast', null, 'audio'],
  ['audible.com', 'Audible', null, 'audio'],
  ['bandcamp.com', 'Bandcamp', null, 'audio'],
  ['deezer.com', 'Deezer', null, 'audio'],
  ['joinclubhouse.com', 'Clubhouse', null, 'audio'],
  ['clubhouse.com', 'Clubhouse', null, 'audio'],
  ['ranlevi.com', 'Ran Levi', 'רן לוי', 'audio'],
  ['osimhistoria.com', 'Osim Historia', 'עושים היסטוריה', 'audio'],
  ['ynet.co.il', 'Ynet', null, 'news'],
  ['ynetnews.com', 'Ynetnews', null, 'news'],
  ['haaretz.co.il', 'Haaretz', 'הארץ', 'news'],
  ['haaretz.com', 'Haaretz', 'הארץ', 'news'],
  ['themarker.com', 'TheMarker', null, 'news'],
  ['mako.co.il', 'mako', null, 'news'],
  ['n12.co.il', 'N12', null, 'news'],
  ['walla.co.il', 'Walla', 'וואלה', 'news'],
  ['maariv.co.il', 'Maariv', 'מעריב', 'news'],
  ['calcalist.co.il', 'Calcalist', 'כלכליסט', 'news'],
  ['calcalistech.com', 'Calcalist', 'כלכליסט', 'news'],
  ['globes.co.il', 'Globes', 'גלובס', 'news'],
  ['kan.org.il', 'Kan', 'כאן', 'news'],
  ['israelhayom.co.il', 'Israel Hayom', 'ישראל היום', 'news'],
  ['13tv.co.il', 'Reshet 13', 'רשת 13', 'news'],
  ['now14.co.il', 'Channel 14', 'עכשיו 14', 'news'],
  ['davar1.co.il', 'Davar', 'דבר', 'news'],
  ['zman.co.il', 'Zman Israel', 'זמן ישראל', 'news'],
  ['srugim.co.il', 'Srugim', 'סרוגים', 'news'],
  ['kikar.co.il', 'Kikar HaShabbat', 'כיכר השבת', 'news'],
  ['inn.co.il', 'Arutz 7', 'ערוץ 7', 'news'],
  ['bizportal.co.il', 'Bizportal', 'ביזפורטל', 'news'],
  ['geektime.co.il', 'Geektime', 'גיקטיים', 'news'],
  ['sport5.co.il', 'Sport 5', 'ספורט 5', 'news'],
  ['one.co.il', 'ONE', null, 'news'],
  ['timesofisrael.com', 'The Times of Israel', null, 'news'],
  ['jpost.com', 'The Jerusalem Post', null, 'news'],
  ['i24news.tv', 'i24NEWS', null, 'news'],
  ['nytimes.com', 'The New York Times', null, 'news'],
  ['washingtonpost.com', 'The Washington Post', null, 'news'],
  ['theguardian.com', 'The Guardian', null, 'news'],
  ['bbc.co.uk', 'BBC', null, 'news'],
  ['bbc.com', 'BBC', null, 'news'],
  ['cnn.com', 'CNN', null, 'news'],
  ['reuters.com', 'Reuters', null, 'news'],
  ['apnews.com', 'AP News', null, 'news'],
  ['bloomberg.com', 'Bloomberg', null, 'news'],
  ['wsj.com', 'The Wall Street Journal', null, 'news'],
  ['ft.com', 'Financial Times', null, 'news'],
  ['economist.com', 'The Economist', null, 'news'],
  ['axios.com', 'Axios', null, 'news'],
  ['theatlantic.com', 'The Atlantic', null, 'news'],
  ['newyorker.com', 'The New Yorker', null, 'news'],
  ['facebook.com', 'Facebook', null, 'social'],
  ['fb.me', 'Facebook', null, 'social'],
  ['fb.watch', 'Facebook', null, 'social'],
  ['instagram.com', 'Instagram', null, 'social'],
  ['threads.net', 'Threads', null, 'social'],
  ['threads.com', 'Threads', null, 'social'],
  ['linkedin.com', 'LinkedIn', null, 'social'],
  ['lnkd.in', 'LinkedIn', null, 'social'],
  ['reddit.com', 'Reddit', null, 'social'],
  ['redd.it', 'Reddit', null, 'social'],
  ['t.me', 'Telegram', null, 'social'],
  ['telegram.me', 'Telegram', null, 'social'],
  ['whatsapp.com', 'WhatsApp', null, 'social'],
  ['wa.me', 'WhatsApp', null, 'social'],
  ['bsky.app', 'Bluesky', null, 'social'],
  ['mastodon.social', 'Mastodon', null, 'social'],
  ['discord.com', 'Discord', null, 'social'],
  ['discord.gg', 'Discord', null, 'social'],
  ['pinterest.com', 'Pinterest', null, 'social'],
  ['tumblr.com', 'Tumblr', null, 'social'],
  ['medium.com', 'Medium', null, 'social'],
  ['substack.com', 'Substack', null, 'social'],
  ['wikipedia.org', 'Wikipedia', 'ויקיפדיה', 'reference'],
  ['wikimedia.org', 'Wikimedia', null, 'reference'],
  ['imdb.com', 'IMDb', null, 'reference'],
  ['goodreads.com', 'Goodreads', null, 'reference'],
  ['archive.org', 'Internet Archive', null, 'reference'],
  ['google.com', 'Google', null, 'reference'],
  ['maps.app.goo.gl', 'Google Maps', null, 'reference'],
  ['docs.google.com', 'Google Docs', null, 'reference'],
  ['drive.google.com', 'Google Drive', null, 'reference'],
  ['nli.org.il', 'National Library of Israel', 'הספרייה הלאומית', 'reference'],
  ['github.com', 'GitHub', null, 'tech'],
  ['gitlab.com', 'GitLab', null, 'tech'],
  ['stackoverflow.com', 'Stack Overflow', null, 'tech'],
  ['apps.apple.com', 'App Store', null, 'tech'],
  ['itunes.apple.com', 'App Store', null, 'tech'],
  ['play.google.com', 'Google Play', null, 'tech'],
  ['apple.com', 'Apple', null, 'tech'],
  ['producthunt.com', 'Product Hunt', null, 'tech'],
  ['theverge.com', 'The Verge', null, 'tech'],
  ['techcrunch.com', 'TechCrunch', null, 'tech'],
  ['wired.com', 'Wired', null, 'tech'],
  ['arstechnica.com', 'Ars Technica', null, 'tech'],
  ['engadget.com', 'Engadget', null, 'tech'],
  ['9to5mac.com', '9to5Mac', null, 'tech'],
  ['macrumors.com', 'MacRumors', null, 'tech'],
  ['iphoneil.net', 'iPhoneIL', null, 'tech'],
  ['amazon.com', 'Amazon', null, 'shopping'],
  ['amzn.to', 'Amazon', null, 'shopping'],
  ['aliexpress.com', 'AliExpress', null, 'shopping'],
  ['ebay.com', 'eBay', null, 'shopping'],
  ['etsy.com', 'Etsy', null, 'shopping'],
  ['kickstarter.com', 'Kickstarter', null, 'shopping'],
  ['ksp.co.il', 'KSP', null, 'shopping'],
  ['ivory.co.il', 'Ivory', null, 'shopping'],
  ['zap.co.il', 'Zap', 'זאפ', 'shopping'],
];

const TABLE = new Map<string, Row>(ROWS.map((r) => [r[0], r]));

export interface Site {
  key: string;
  en: string;
  he: string;
  cat: SiteCat;
}

export function siteOf(domain: string): Site {
  let d = domain;
  while (d.includes('.')) {
    const row = TABLE.get(d);
    if (row) return { key: row[0], en: row[1], he: row[2] ?? row[1], cat: row[3] };
    d = d.slice(d.indexOf('.') + 1);
  }
  return { key: domain, en: domain, he: domain, cat: 'other' };
}

export function domainOf(url: string): string | null {
  try {
    const u = new URL(url);
    let h = u.hostname.toLowerCase().replace(/^(www|m|mobile|amp)\./, '');
    if (h === 'youtu.be') h = 'youtube.com';
    if (/(^|\.)((twitter|x)\.com|t\.co|pic\.twitter\.com)$/.test(h)) return null;
    return h;
  } catch {
    return null;
  }
}

const TRACKING = /^(utm_\w+|fbclid|gclid|igshid|igsh|mc_cid|mc_eid|ref_src|ref_url|si|s|feature)$/i;

export function normalizeUrl(url: string): string | null {
  if (!domainOf(url)) return null;
  try {
    const u = new URL(url);
    u.hash = '';
    for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
    u.hostname = u.hostname.toLowerCase().replace(/^(www|m|mobile|amp)\./, '');
    let s = u.toString();
    if (s.endsWith('/') && u.pathname !== '/' && !u.search) s = s.slice(0, -1);
    else if (u.pathname === '/' && !u.search) s = s.slice(0, -1);
    return s;
  } catch {
    return null;
  }
}
