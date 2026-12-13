// "Remind me when it's ready": a dialog that puts a reminder in the visitor's own calendar,
// a day or so from now, for when X has prepared the archive. See ./reminder.ts.

import { useEffect, useMemo, useRef, useState } from 'react';
import { CircleAlert, Moon, SlidersHorizontal, Sun, Sunrise, X, type LucideIcon } from 'lucide-react';
import { siApple, siGooglecalendar } from 'simple-icons';
import { useI18n } from '../i18n';
import { homeUrl } from '../site';
import { captureError, track } from '../telemetry';
import { download } from '../share/files';
import { Brand } from '../ui/Brand';
import { Icon } from '../ui/Icon';
import { PALETTES, type Palette } from '../ui/theme';
import {
  ICS_FILENAME,
  MIN_WAIT_MS,
  SLOTS,
  daysApart,
  defaultSlot,
  fromLocalInput,
  googleCalendarUrl,
  icsFile,
  isApple,
  isIOS,
  isIOSSafari,
  slotTime,
  toLocalInput,
  type Reminder,
  type Slot,
} from './reminder';

type Choice = Slot | 'custom';
const CHOICES: Choice[] = [...SLOTS, 'custom'];
const CHOICE_ICONS: Record<Choice, LucideIcon> = { morning: Sunrise, noon: Sun, evening: Moon, custom: SlidersHorizontal };

interface Props {
  open: boolean;
  onClose: () => void;
  /** Where the dialog was opened from, for the usage counts. */
  from: string;
  pal?: Palette;
}

export function ReminderSheet({ open, onClose, from, pal = PALETTES.grape }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby="remind-title"
      className="m-0 mt-auto max-h-none w-full max-w-none border-0 bg-transparent p-0 backdrop:bg-black/60 backdrop:backdrop-blur-sm sm:m-auto sm:w-[480px]"
      style={{ color: pal.ink }}
    >
      {/* Mounted for each opening, so it starts again from the time it is opened. */}
      {open && <ReminderBody onClose={onClose} from={from} pal={pal} />}
    </dialog>
  );
}

// Safari on iPhone and iPad will not go to a data: address it is sent to (location.href), and does
// nothing. As a download link it opens the file, and from there the event goes to Calendar.
// Opened in the same tab, as a new one would be blocked.
function openInSafari(text: string) {
  const a = document.createElement('a');
  a.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(text)}`;
  a.download = ICS_FILENAME;
  a.target = '_self';
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function ReminderBody({ onClose, from, pal }: { onClose: () => void; from: string; pal: Palette }) {
  const { t, lang } = useI18n();
  const r = t.remind;
  const [now] = useState(() => new Date());
  const [choice, setChoice] = useState<Choice>(() => defaultSlot(now));
  const [custom, setCustom] = useState(() => toLocalInput(slotTime(defaultSlot(now), now)));

  const times = useMemo(() => Object.fromEntries(SLOTS.map((s) => [s, slotTime(s, now)])) as Record<Slot, Date>, [now]);
  const apple = useMemo(() => typeof navigator !== 'undefined' && isApple(), []);
  const ios = useMemo(() => typeof navigator !== 'undefined' && isIOS(), []);
  const iosSafari = useMemo(() => ios && isIOSSafari(), [ios]);
  // The calendar file comes first on Apple devices, except in a browser there that cannot open it.
  const fileFirst = apple && (!ios || iosSafari);
  const [needSafari, setNeedSafari] = useState(false);

  const start = choice === 'custom' ? fromLocalInput(custom) : times[choice];
  const past = !start || start.getTime() <= Date.now();
  const soon = !!start && !past && start.getTime() - now.getTime() < MIN_WAIT_MS;
  const reminder: Reminder | null = start && !past ? { start, title: r.event.title, details: r.event.details, url: homeUrl(lang) } : null;

  const loc = lang === 'he' ? 'he-IL' : 'en-US';
  const time = (d: Date) => d.toLocaleTimeString(loc, { hour: 'numeric', minute: '2-digit' });
  const day = (d: Date) => {
    const n = daysApart(now, d);
    return n === 1 ? r.tomorrow : n === 2 ? r.dayAfter : d.toLocaleDateString(loc, { weekday: 'long' });
  };

  // Counted with a beacon: the page may lose focus right after (a download, a calendar app).
  const report = (calendar: 'ics' | 'google') =>
    reminder && track('reminder_added', { calendar, slot: choice, from, hours: Math.round((reminder.start.getTime() - now.getTime()) / 3_600_000) }, { beacon: true });

  const addFile = () => {
    if (!reminder) return;
    if (ios && !iosSafari) {
      setNeedSafari(true);
      return;
    }
    report('ics');
    try {
      const text = icsFile(reminder);
      if (ios) openInSafari(text);
      else download(new Blob([text], { type: 'text/calendar;charset=utf-8' }), ICS_FILENAME);
    } catch (e) {
      captureError(e, 'reminder_ics');
    }
  };

  const action =
    'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border-0 px-5 text-[15px] font-black no-underline transition-transform active:scale-95 disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40';
  const soft = { background: pal.soft, color: pal.ink };
  const primary = { background: pal.accent, color: pal.bg };

  const fileButton = (main: boolean) => (
    <button key="ics" className={action} style={main ? primary : soft} disabled={!reminder} onClick={addFile}>
      {/* Its own span: the page's base style gives buttons the surrounding font. */}
      <span className="inline-flex items-center gap-2 text-[15px] font-black">
        <Brand icon={siApple} /> {r.ics}
      </span>
    </button>
  );
  const googleLink = (main: boolean) => (
    <a
      key="google"
      href={reminder ? googleCalendarUrl(reminder) : undefined}
      // Without an address while no good time is chosen: still a link, marked as unavailable.
      role="link"
      target="_blank"
      rel="noopener noreferrer"
      aria-disabled={!reminder}
      onClick={() => report('google')}
      className={action}
      style={main ? primary : soft}
    >
      <Brand icon={siGooglecalendar} /> {r.google}
    </a>
  );

  return (
    <div
      className="max-h-[92dvh] overflow-y-auto rounded-t-[28px] px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-5 shadow-2xl sm:rounded-[28px]"
      style={{ background: pal.bg }}
    >
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 id="remind-title" className="text-2xl font-black">
          {r.title}
        </h2>
        <button className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-0" style={soft} onClick={onClose} aria-label={t.common.close}>
          <Icon as={X} />
        </button>
      </div>
      <p className="mb-4 font-medium leading-snug opacity-90">{r.lead}</p>

      <div role="radiogroup" aria-label={r.slotsLabel} className="grid grid-cols-2 gap-2">
        {CHOICES.map((c) => {
          const on = choice === c;
          const at = c === 'custom' ? null : times[c];
          return (
            <button
              key={c}
              role="radio"
              aria-checked={on}
              onClick={() => setChoice(c)}
              className="flex min-h-[68px] items-center gap-3 rounded-2xl border-2 px-3 py-2 text-start transition-colors"
              style={on ? { background: pal.accent, color: pal.bg, borderColor: pal.accent } : { ...soft, borderColor: 'transparent' }}
            >
              <Icon as={CHOICE_ICONS[c]} className="text-[20px]" />
              <span className="flex flex-col leading-tight">
                <span className="text-[16px] font-black">{r.slots[c]}</span>
                {at && (
                  <span className="text-[13px] font-semibold opacity-80">
                    {day(at)} · <span dir="ltr">{time(at)}</span>
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {choice === 'custom' && (
        <label className="mt-3 block">
          <span className="mb-1 block text-sm font-bold opacity-85">{r.customLabel}</span>
          <input
            type="datetime-local"
            value={custom}
            min={toLocalInput(now)}
            onChange={(e) => setCustom(e.target.value)}
            className="min-h-12 w-full rounded-2xl border-0 px-4 text-[16px] font-bold"
            style={{ ...soft, colorScheme: 'dark' }}
          />
        </label>
      )}

      {(past || soon) && (
        <p className="mt-3 flex items-start gap-2 text-sm font-bold" style={{ color: pal.accent2 }} role="status">
          <Icon as={CircleAlert} className="mt-[2px]" />
          {past ? r.past : r.soon}
        </p>
      )}

      <div className="mt-5 grid gap-2">{fileFirst ? [fileButton(true), googleLink(false)] : [googleLink(true), fileButton(false)]}</div>
      {needSafari && (
        <p className="mb-0 mt-3 flex items-start gap-2 text-sm font-bold" style={{ color: pal.accent2 }} role="status">
          <Icon as={CircleAlert} className="mt-[2px]" />
          {r.openInSafari}
        </p>
      )}
      <p className="mb-0 mt-3 text-[13px] font-medium leading-snug opacity-75">
        {`${ios ? r.icsHintIOS : r.icsHint} ${r.privacy}`}
      </p>
    </div>
  );
}
