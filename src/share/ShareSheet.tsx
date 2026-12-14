// Sharing, in two places:
// - ShareSheet: a dialog to share a story card (the image itself, or a post with a link) or the site.
// - SiteShare: a section of plain share links for the site, which also works without JavaScript.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Check, Copy, Download, Heart, Link2, Loader2, Mail, Share2, X } from 'lucide-react';
import { siBluesky, siFacebook, siReddit, siTelegram, siThreads, siWhatsapp, siX, type SimpleIcon } from 'simple-icons';
import { useI18n } from '../i18n';
import { homeUrl } from '../site';
import { captureError, track } from '../telemetry';
import { Brand } from '../ui/Brand';
import { Icon } from '../ui/Icon';
import { PALETTES, type Palette } from '../ui/theme';
import { canCopyImage, canShareFile, copyImage, download, isTouchDevice } from './files';
import { NETWORKS, TAKES_PASTED_IMAGE, shareUrl, type NetworkId, type ShareMessage } from './networks';
import type { CardChoice, CardVariant } from '../story/types';
import type { PostLite } from '../stats/types';

const LOGOS: Record<NetworkId, SimpleIcon | null> = {
  x: siX,
  whatsapp: siWhatsapp,
  telegram: siTelegram,
  facebook: siFacebook,
  threads: siThreads,
  bluesky: siBluesky,
  reddit: siReddit,
  email: null,
};

function NetworkLogo({ id }: { id: NetworkId }) {
  const logo = LOGOS[id];
  return logo ? <Brand icon={logo} /> : <Icon as={Mail} strokeWidth={2.25} />;
}

/** A link that opens the network's "new post" screen. Email opens the mail app, in place. */
function NetworkLink({
  id,
  message,
  onPick,
  className,
  style,
  children,
}: {
  id: NetworkId;
  message: ShareMessage;
  onPick?: (id: NetworkId) => void;
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <a
      href={shareUrl(id, message)}
      {...(id !== 'email' && { target: '_blank', rel: 'noopener noreferrer' })}
      onClick={() => onPick?.(id)}
      title={t.share.on(t.share.networks[id])}
      className={className}
      style={style}
    >
      {children}
    </a>
  );
}

function siteMessage(t: ReturnType<typeof useI18n>['t'], lang: 'en' | 'he'): ShareMessage {
  return {
    text: t.share.site.text,
    subject: t.share.site.subject,
    url: homeUrl(lang),
  };
}

export interface CardShare {
  /** The slide id; a new id renders a new image. */
  id: string;
  /** A quiz: offer the question (for friends to guess) or the answer. */
  variants?: boolean;
  /** A slide that lists posts: with more than one, offer the first (the default) or a chosen one. */
  posts?: PostLite[];
  render: (choice: CardChoice) => Promise<Blob>;
  filename: (choice: CardChoice) => string;
  year: number | 'all';
}

interface SheetProps {
  open: boolean;
  onClose: () => void;
  /** The card to share. Leave out to share the site. */
  card?: CardShare;
  /** Where the sheet was opened from, for the usage counts. */
  from: string;
  pal?: Palette;
}

export function ShareSheet({ open, onClose, card, from, pal = PALETTES.grape }: SheetProps) {
  const { t, f, lang } = useI18n();
  const s = t.share;
  const ref = useRef<HTMLDialogElement>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState<'link' | 'image' | null>(null);
  const [variant, setVariant] = useState<CardVariant>('question');
  const [postMode, setPostMode] = useState<'first' | 'choose'>('first');
  const [picked, setPicked] = useState<string | null>(null);
  const touch = useMemo(isTouchDevice, []);
  const copyOk = useMemo(canCopyImage, []);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
    if (open) setDone(null);
  }, [open]);

  // Each image is rendered once per opening (a quiz has two), and kept while the sheet is open,
  // so switching between the question and the answer is instant. The renderer is read through
  // a ref so a new function from a re-render does not start a new image.
  const render = useRef(card?.render);
  render.current = card?.render;
  const cardId = card?.id;
  const which = card?.variants ? variant : undefined;
  // The post the card leads with: none (the list as it is) until another one is chosen.
  const posts = card?.posts ?? [];
  const manyPosts = posts.length > 1;
  const chosen = picked ?? posts[0]?.id;
  const post = manyPosts && postMode === 'choose' && chosen !== posts[0].id ? chosen : undefined;
  // The picked post stays in full view in its list: when the list opens, and when the arrow keys move.
  const postList = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = postList.current;
    const on = list?.querySelector('input:checked')?.closest('label');
    if (!list || !on) return;
    const top = on.offsetTop - 4;
    const bottom = on.offsetTop + on.offsetHeight + 4;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }, [postMode, chosen]);
  const images = useRef(new Map<string, { blob: Blob; url: string }>());
  const opening = useRef(0);
  useEffect(() => {
    if (!open) return;
    opening.current++;
    const kept = images.current;
    return () => {
      // Drop the preview with its URL, or the next opening shows a revoked image for a frame.
      setPreview(null);
      setBlob(null);
      for (const im of kept.values()) URL.revokeObjectURL(im.url);
      kept.clear();
      // The next quiz opens on its question again, and the next list on its first post.
      setVariant('question');
      setPostMode('first');
      setPicked(null);
    };
  }, [open, cardId]);
  useEffect(() => {
    if (!open || !cardId || !render.current) return;
    const key = `${which ?? 'card'}|${post ?? ''}`;
    const hit = images.current.get(key);
    setFailed(false);
    if (hit) {
      setBlob(hit.blob);
      setPreview(hit.url);
      return;
    }
    let live = true;
    const at = opening.current;
    setBlob(null);
    setPreview(null);
    render.current({ variant: which, post }).then(
      (b) => {
        // An image that arrives after the sheet closed, or for another card, is not kept.
        if (at !== opening.current) return;
        const url = URL.createObjectURL(b);
        images.current.set(key, { blob: b, url });
        if (live) {
          setBlob(b);
          setPreview(url);
        }
      },
      (e) => {
        if (!live) return;
        setFailed(true);
        captureError(e, 'share_card');
      },
    );
    return () => {
      live = false;
    };
  }, [open, cardId, which, post]);

  const message: ShareMessage = card
    ? {
        text: which === 'question' ? s.card.questionText(card.year) : s.card.text(card.year),
        subject: s.card.subject(card.year),
        url: homeUrl(lang),
      }
    : siteMessage(t, lang);
  const filename = card?.filename({ variant: which, post }) ?? '';
  const file = useMemo(() => (blob && filename ? new File([blob], filename, { type: 'image/png' }) : null), [blob, filename]);
  const shareFileOk = !!file && canShareFile(file);
  const shareTextOk = !card && typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  // Counted with a beacon: the page may go to the background right after (a share sheet, an app).
  const report = (via: string) =>
    card
      ? track('card_shared', { slide: card.id, via, variant: which, post: manyPosts ? (post ? 'chosen' : 'first') : undefined }, { beacon: true })
      : track('site_shared', { via, from }, { beacon: true });
  const flash = (what: 'link' | 'image') => {
    setDone(what);
    setTimeout(() => setDone((d) => (d === what ? null : d)), 2500);
  };
  const nativeShare = async (data: ShareData) => {
    try {
      await navigator.share(data);
      report('native');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') captureError(e, 'share_native');
    }
  };
  const copyLink = () =>
    navigator.clipboard?.writeText(message.url).then(
      () => {
        flash('link');
        report('copy_link');
      },
      (e) => captureError(e, 'copy_link'),
    );
  const copyCard = () =>
    blob &&
    copyImage(blob).then(
      () => {
        flash('image');
        report('copy_image');
      },
      (e) => captureError(e, 'copy_image'),
    );
  // On a computer, a network that takes a pasted image gets the card on the clipboard on the way.
  const onNetwork = (id: NetworkId) => {
    if (card && blob && !touch && copyOk && TAKES_PASTED_IMAGE.has(id))
      copyImage(blob).then(
        () => flash('image'),
        () => {},
      );
    report(id);
  };

  const hint = !card ? null : touch ? (shareFileOk ? s.card.hintPhone : s.card.hintNoCopy) : copyOk ? s.card.hintComputer : s.card.hintNoCopy;
  const action =
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-0 px-5 transition-transform active:scale-95 disabled:opacity-40';
  const soft = { background: pal.soft, color: pal.ink };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby="share-title"
      className="m-0 mt-auto max-h-none w-full max-w-none border-0 bg-transparent p-0 backdrop:bg-black/60 backdrop:backdrop-blur-sm sm:m-auto sm:w-[460px]"
      style={{ color: pal.ink }}
    >
      {open && (
        <div
          className="max-h-[92dvh] overflow-y-auto rounded-t-[28px] px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-5 shadow-2xl sm:rounded-[28px]"
          style={{ background: pal.bg }}
        >
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 id="share-title" className="text-2xl font-black">
              {card ? s.card.title : s.site.title}
            </h2>
            <button className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-0" style={soft} onClick={onClose} aria-label={t.common.close}>
              <Icon as={X} />
            </button>
          </div>

          {card?.variants && (
            <div role="radiogroup" aria-label={s.card.variants.label} className="mb-4 flex gap-1 rounded-full p-1" style={soft}>
              {(['question', 'answer'] as const).map((v) => (
                <button
                  key={v}
                  role="radio"
                  aria-checked={variant === v}
                  onClick={() => setVariant(v)}
                  className="min-h-10 flex-1 rounded-full border-0 transition-colors"
                  style={variant === v ? { background: pal.accent, color: pal.bg } : { background: 'transparent', color: pal.ink }}
                >
                  {s.card.variants[v]}
                </button>
              ))}
            </div>
          )}
          {manyPosts && (
            <div className="mb-4">
              <div role="radiogroup" aria-label={s.card.post.label} className="flex gap-1 rounded-full p-1" style={soft}>
                {(['first', 'choose'] as const).map((m) => (
                  <button
                    key={m}
                    role="radio"
                    aria-checked={postMode === m}
                    onClick={() => setPostMode(m)}
                    className="min-h-10 flex-1 rounded-full border-0 transition-colors"
                    style={postMode === m ? { background: pal.accent, color: pal.bg } : { background: 'transparent', color: pal.ink }}
                  >
                    {s.card.post[m]}
                  </button>
                ))}
              </div>
              {postMode === 'choose' && (
                // Native radios: one tab stop, and the arrow keys move between the posts.
                <div
                  ref={postList}
                  role="radiogroup"
                  aria-label={s.card.post.list}
                  className="relative mt-2 max-h-[min(26dvh,232px)] space-y-1 overflow-y-auto overscroll-contain rounded-2xl p-1"
                  style={soft}
                >
                  {posts.map((p, i) => {
                    const on = p.id === chosen;
                    return (
                      <label
                        key={p.id}
                        className="relative flex cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 outline-offset-2 has-[:focus-visible]:outline-2"
                        style={on ? { background: pal.accent, color: pal.bg } : undefined}
                      >
                        <input type="radio" name="card-post" value={p.id} checked={on} onChange={() => setPicked(p.id)} className="sr-only" />
                        <span className="num w-5 shrink-0 pt-px text-center text-[14px] font-black opacity-80">{f.n(i + 1)}</span>
                        <span className="min-w-0 flex-1">
                          <span dir="auto" className="line-clamp-2 break-words text-[14px] font-bold leading-snug">
                            {p.text || s.card.post.noText}
                          </span>
                          <span className="num mt-0.5 flex items-center gap-1 text-[12px] font-medium opacity-75">
                            {f.date(p.ts, true)} · <Icon as={Heart} /> {f.n(p.likes)}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {card ? (
            <div className="mb-4 flex justify-center">
              <div className="relative grid aspect-[9/16] h-[min(34dvh,300px)] place-items-center overflow-hidden rounded-2xl" style={soft}>
                {preview ? (
                  <img src={preview} alt={s.card.imageAlt} className="h-full w-full object-cover" />
                ) : failed ? (
                  <p className="px-4 text-center text-sm font-bold">{s.card.failed}</p>
                ) : (
                  <span className="flex flex-col items-center gap-2 px-3 text-center text-xs font-bold opacity-80">
                    <Icon as={Loader2} className="animate-spin text-2xl" />
                    {s.card.preparing}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <>
              <p className="mb-3 font-medium opacity-90">{s.site.lead}</p>
              <p className="mb-4 rounded-2xl p-4 text-[15px] leading-relaxed" style={soft}>
                {message.text}{' '}
                <span dir="ltr" className="font-bold">
                  {message.url.replace(/^https:\/\//, '')}
                </span>
              </p>
            </>
          )}

          <div className="flex flex-wrap gap-2">
            {card && shareFileOk && (
              <button className={action} style={{ background: pal.accent, color: pal.bg }} onClick={() => nativeShare({ files: [file!], title: message.subject })}>
                <Icon as={Share2} /> {s.card.shareImage}
              </button>
            )}
            {card && (
              <button
                className={action}
                style={shareFileOk ? soft : { background: pal.accent, color: pal.bg }}
                disabled={!blob}
                onClick={() => blob && (download(blob, filename), report('download'))}
              >
                <Icon as={Download} /> {s.card.download}
              </button>
            )}
            {card && copyOk && (
              <button className={action} style={soft} disabled={!blob} onClick={copyCard}>
                <Icon as={done === 'image' ? Check : Copy} /> {done === 'image' ? s.card.imageCopied : s.card.copyImage}
              </button>
            )}
            {shareTextOk && (
              <button
                className={action}
                style={{ background: pal.accent, color: pal.bg }}
                onClick={() =>
                  nativeShare({
                    title: message.subject,
                    text: message.text,
                    url: message.url,
                  })
                }
              >
                <Icon as={Share2} /> {s.more}
              </button>
            )}
            {!card && (
              <button className={action} style={soft} onClick={copyLink}>
                <Icon as={done === 'link' ? Check : Link2} /> {done === 'link' ? s.linkCopied : s.copyLink}
              </button>
            )}
          </div>
          {hint && <p className="mb-0 mt-3 text-[13px] font-medium leading-snug opacity-75">{hint}</p>}

          <h3 className="kicker mb-3 mt-6 text-xs opacity-75">{s.postTo}</h3>
          <div className="grid grid-cols-4 gap-x-2 gap-y-3">
            {NETWORKS.map((id) => (
              <NetworkLink
                key={id}
                id={id}
                message={message}
                onPick={onNetwork}
                className="flex flex-col items-center gap-1.5 text-center text-[12px] font-bold text-inherit no-underline"
              >
                <span className="grid h-12 w-12 place-items-center rounded-full text-[20px] transition-transform active:scale-95" style={soft}>
                  <NetworkLogo id={id} />
                </span>
                {s.networks[id]}
              </NetworkLink>
            ))}
          </div>

          {card && (
            <button className={`${action} mt-5 w-full`} style={soft} onClick={copyLink}>
              <Icon as={done === 'link' ? Check : Link2} /> {done === 'link' ? s.linkCopied : s.copyLink}
            </button>
          )}
        </div>
      )}
    </dialog>
  );
}

/**
 * The site's share links as a page section. Plain links, so it also works on the guide page,
 * which has no JavaScript; with `interactive`, it adds "Copy link" and the device's share sheet.
 */
export function SiteShare({ from, interactive = true, pal = PALETTES.grape, className = '' }: { from: string; interactive?: boolean; pal?: Palette; className?: string }) {
  const { t, lang } = useI18n();
  const s = t.share;
  const message = siteMessage(t, lang);
  const [copied, setCopied] = useState(false);
  const [canNative, setCanNative] = useState(false);
  // Checked after the first render, so the page rendered at build time matches.
  useEffect(() => setCanNative(typeof navigator.share === 'function'), []);
  const pill =
    'inline-flex h-11 items-center gap-2 rounded-full border-0 px-4 text-[15px] font-bold text-inherit no-underline transition-transform hover:scale-105 focus-visible:scale-105 active:scale-95';
  return (
    <section className={className} aria-labelledby={`share-${from}`}>
      <h2 id={`share-${from}`} className="display text-[clamp(30px,4.5vw,44px)]">
        {s.site.title}
      </h2>
      <p className="mb-5 mt-3 text-[17px] font-medium opacity-90">{s.site.lead}</p>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {interactive && canNative && (
          <li>
            <button
              className={pill}
              style={{ background: pal.accent, color: pal.bg }}
              onClick={() =>
                navigator
                  .share({
                    title: message.subject,
                    text: message.text,
                    url: message.url,
                  })
                  .then(
                    () => track('site_shared', { via: 'native', from }, { beacon: true }),
                    () => {},
                  )
              }
            >
              <Icon as={Share2} /> {s.more}
            </button>
          </li>
        )}
        {NETWORKS.map((id) => (
          <li key={id}>
            <NetworkLink id={id} message={message} onPick={(n) => track('site_shared', { via: n, from }, { beacon: true })} className={pill} style={{ background: pal.soft }}>
              <span className="text-[17px]">
                <NetworkLogo id={id} />
              </span>
              {s.networks[id]}
            </NetworkLink>
          </li>
        ))}
        {interactive && (
          <li>
            <button
              className={pill}
              style={{ background: pal.soft, color: pal.ink }}
              onClick={() =>
                navigator.clipboard?.writeText(message.url).then(
                  () => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2500);
                    track('site_shared', { via: 'copy_link', from }, { beacon: true });
                  },
                  () => {},
                )
              }
            >
              <Icon as={copied ? Check : Link2} /> {copied ? s.linkCopied : s.copyLink}
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}
