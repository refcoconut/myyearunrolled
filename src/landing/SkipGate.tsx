import { useI18n } from '../i18n';

export function SkipGate({ onChoose }: { onChoose: (skip: boolean) => void }) {
  const { t } = useI18n();
  return (
    <div className="grid min-h-[100dvh] place-items-center px-6" style={{ background: '#14141a', color: '#f2f2f5' }}>
      <div className="w-full max-w-md" role="dialog" aria-modal="true" aria-labelledby="skip-title">
        <h1 id="skip-title" className="text-3xl font-black">
          {t.sensitive.title}
        </h1>
        <p className="mt-4 text-lg leading-relaxed opacity-90">{t.sensitive.body}</p>
        <div className="mt-8 flex flex-col gap-3">
          <button onClick={() => onChoose(true)} className="rounded-full border-0 bg-white px-6 py-3.5 text-base font-black text-[#14141a]" autoFocus>
            {t.sensitive.skip}
          </button>
          <button onClick={() => onChoose(false)} className="rounded-full border-0 bg-white/10 px-6 py-3.5 text-base font-bold text-inherit">
            {t.sensitive.show}
          </button>
        </div>
        <p className="mt-6 text-sm opacity-60">{t.sensitive.later}</p>
      </div>
    </div>
  );
}
