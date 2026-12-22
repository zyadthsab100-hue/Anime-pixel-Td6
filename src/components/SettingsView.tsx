import React, { useEffect, useState } from 'react';
import { Languages, Save, UserRound } from 'lucide-react';
import { getNameChangeCooldownRemaining, NAME_CHANGE_COOLDOWN_MS } from '../game/rules';
import { LanguageToggle, useLanguage } from '../i18n';

interface SettingsViewProps {
  displayName: string;
  displayNameChangedAt: number;
  onChangeDisplayName: (name: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  displayName,
  displayNameChangedAt,
  onChangeDisplayName,
}) => {
  const { language, t } = useLanguage();
  const [nameDraft, setNameDraft] = useState(displayName);
  const [now, setNow] = useState(Date.now);
  const trimmedName = nameDraft.trim();
  const remainingMs = getNameChangeCooldownRemaining(displayNameChangedAt, now);
  const canChangeName = remainingMs === 0;
  const nextChangeAt = displayNameChangedAt + NAME_CHANGE_COOLDOWN_MS;
  const displayableNextChangeAt = Math.min(nextChangeAt, 8_640_000_000_000_000);

  useEffect(() => {
    setNameDraft(displayName);
  }, [displayName]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!trimmedName || trimmedName === displayName || !canChangeName) return;
    onChangeDisplayName(trimmedName);
  };

  const availableDate = new Date(displayableNextChangeAt).toLocaleString(language === 'ar' ? 'ar' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl sm:text-3xl font-black text-white">{t('الإعدادات')}</h1>
        <p className="mt-1 text-sm text-slate-300">{t('إدارة اللغة واسم اللاعب.')}</p>
      </header>

      <section className="anime-frame max-w-3xl p-5 sm:p-7 space-y-5">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-[#172848] border border-[#38bdf8]/50 text-[#7dd3fc]">
            <Languages className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-black text-white">{t('لغة اللعبة')}</h2>
            <p className="text-xs text-slate-400">{t('اختر لغة العرض واتجاه الواجهة.')}</p>
          </div>
          <div className="ms-auto">
            <LanguageToggle />
          </div>
        </div>

        <div className="border-t border-[#2c3b62]" />

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#172848] border border-[#f5b935]/50 text-[#fde68a]">
              <UserRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-black text-white">{t('اسم اللاعب')}</h2>
              <p className="text-xs text-slate-400">{t('يمكنك تغيير اسمك مرة واحدة كل 7 أيام.')}</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={nameDraft}
              onChange={(event) => setNameDraft(event.target.value)}
              maxLength={32}
              aria-label={t('اسم اللاعب')}
              className="min-w-0 flex-1 bg-[#0b1020] border-2 border-[#2c3b62] text-white px-3 py-2.5"
            />
            <button
              type="submit"
              disabled={!canChangeName || !trimmedName || trimmedName === displayName}
              className="anime-btn inline-flex items-center justify-center gap-2 bg-[#f5b935] border-2 border-[#fef08a] text-[#090d1a] font-black px-5 py-2.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              {t('حفظ الاسم')}
            </button>
          </div>

          {canChangeName ? (
            <p className="text-xs text-emerald-300">{t('تغيير الاسم متاح الآن.')}</p>
          ) : (
            <p className="text-xs text-amber-200">
              {t('يمكنك تغيير الاسم مجدداً في')} <time dateTime={new Date(displayableNextChangeAt).toISOString()}>{availableDate}</time>
            </p>
          )}
        </form>
      </section>
    </div>
  );
};
