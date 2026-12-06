import { Mail } from 'lucide-react';
import { siBluesky, siBuymeacoffee, siTelegram, siX, type SimpleIcon } from 'simple-icons';
import { useI18n } from '../i18n';
import { Icon } from './Icon';

function Brand({ icon }: { icon: SimpleIcon }) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden className="inline-block shrink-0">
      <path d={icon.path} />
    </svg>
  );
}

const linkCls = 'inline-flex items-center justify-center gap-2 rounded-full bg-white/10 text-inherit no-underline transition-transform hover:scale-105 focus-visible:scale-105';

export function SiteFooter({ className = '' }: { className?: string }) {
  const { t } = useI18n();
  const c = t.credit;
  // The creator's public profiles. Brand icons from Simple Icons (CC0), the mail icon from Lucide.
  const links = [
    { label: c.x, href: 'https://x.com/refaelcohe', icon: <Brand icon={siX} /> },
    { label: c.telegram, href: 'https://t.me/refaelcohen', icon: <Brand icon={siTelegram} /> },
    { label: c.bluesky, href: 'https://bsky.app/profile/refco.bsky.social', icon: <Brand icon={siBluesky} /> },
    { label: c.email, href: 'mailto:Support@Dialoger.app', icon: <Icon as={Mail} strokeWidth={2.25} /> },
  ];
  return (
    <footer className={`flex flex-col items-center gap-4 text-center ${className}`}>
      <p className="text-sm font-bold opacity-80">
        {c.madeBy} <span className="font-black">{c.author}</span>
      </p>
      <nav aria-label={c.links}>
        <ul className="m-0 flex list-none flex-wrap items-center justify-center gap-2 p-0">
          {links.map((l) => (
            <li key={l.href}>
              <a href={l.href} {...(l.href.startsWith('http') && { target: '_blank', rel: 'noopener noreferrer' })} aria-label={l.label} title={l.label} className={`${linkCls} h-10 w-10 text-[17px]`}>
                {l.icon}
              </a>
            </li>
          ))}
          <li>
            <a href="https://buymeacoffee.com/Refael" target="_blank" rel="noopener noreferrer" className={`${linkCls} h-10 px-4 text-sm font-bold`}>
              <span className="text-[16px]">
                <Brand icon={siBuymeacoffee} />
              </span>
              {c.coffee}
            </a>
          </li>
        </ul>
      </nav>
      <p className="max-w-xl text-xs leading-relaxed opacity-60">{c.independent}</p>
    </footer>
  );
}
