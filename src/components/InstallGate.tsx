import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Share } from 'lucide-react';
import { PixelAvatar } from './PixelAvatar';
import { LanguageToggle, useLanguage } from '../i18n';

const FALLBACK_APP_URL = 'https://ais-pre-7a4he3vwhlae4b6jvsw4l5-332726414006.europe-west2.run.app';

function getInstallUrl(): string {
  if (typeof window === 'undefined') return FALLBACK_APP_URL;
  return window.location.origin;
}

function getAndroidChromeIntentUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const scheme = parsed.protocol.replace(':', '');
    return `intent://${parsed.host}/?install=1#Intent;scheme=${scheme};package=com.android.chrome;end`;
  } catch {
    return `${url}/?install=1`;
  }
}

interface InstallGateProps {
  isInstallable: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  totalUnits: number;
  onInstall: () => Promise<boolean>;
}

export const InstallGate: React.FC<InstallGateProps> = ({
  isInstallable,
  isIOS,
  isAndroid,
  totalUnits,
  onInstall,
}) => {
  const { t } = useLanguage();
  const [installing, setInstalling] = useState(false);
  const [justAccepted, setJustAccepted] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const autoTriedRef = useRef(false);
  const installUrl = getInstallUrl();

  // If opened from the Chrome intent (?install=1), auto-attempt the native install prompt once ready
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isIntent = new URLSearchParams(window.location.search).get('install') === '1';
    if (!isIntent || !isInstallable || autoTriedRef.current || justAccepted) return;
    autoTriedRef.current = true;
    setInstalling(true);
    onInstall()
      .then((ok) => {
        if (ok) setJustAccepted(true);
      })
      .catch(() => {})
      .finally(() => setInstalling(false));
  }, [isInstallable, justAccepted, onInstall]);

  const handlePrimaryInstall = async () => {
    if (installing) return;
    setHint(null);

    if (isInstallable) {
      setInstalling(true);
      try {
        const ok = await onInstall();
        if (ok) {
          setJustAccepted(true);
        }
      } finally {
        setInstalling(false);
      }
      return;
    }

    if (isAndroid) {
      const isInChrome =
        typeof navigator !== 'undefined' &&
        /Chrome\//i.test(navigator.userAgent) &&
        !/wv|FBAN|FBAV|Instagram|Telegram|WhatsApp/i.test(navigator.userAgent);
      if (!isInChrome) {
        window.location.href = getAndroidChromeIntentUrl(installUrl);
        return;
      }
      setHint(t('اضغط قائمة المتصفح (⋮) ثم «تثبيت التطبيق»'));
      return;
    }

    if (isIOS) {
      setHint(t('اضغط «مشاركة» ثم «إضافة إلى الشاشة الرئيسية»'));
      return;
    }

    setHint(t('اضغط قائمة المتصفح (⋮) ثم «تثبيت التطبيق»'));
  };

  return (
    <div
      className="relative min-h-screen w-full overflow-hidden bg-[#0b1020] flex items-center justify-center p-4 select-none"
      data-install-gate="true"
    >
      {/* Key art pixel backdrop */}
      <img
        src="/src/assets/images/title_pixel_battle_1797855519829.jpg"
        alt={t('أنمي بيكسل تاور ديفنس')}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover pixelated"
      />
      <div className="absolute inset-0 bg-[#070b17]/82" />

      <main className="relative z-10 w-full max-w-sm anime-frame-gold p-6 sm:p-7 space-y-5 text-center">
        <div className="flex justify-end"><LanguageToggle /></div>
        <div>
          <h1 className="text-3xl font-black text-white">
            {t('أنمي بيكسل')} <span className="text-[#f5b935]">TD</span>
          </h1>
          <p className="text-xs font-bold text-slate-300 mt-1">
            {totalUnits} {t('شخصية وتحول مستقل')}
          </p>
        </div>

        <div className="flex items-end justify-center gap-2 py-1">
          <PixelAvatar unitId="goku_ui" size={44} animate />
          <PixelAvatar unitId="naruto_so6p" size={44} animate />
          <PixelAvatar unitId="luffy_g5" size={52} animate />
          <PixelAvatar unitId="gohan_beast" size={44} animate />
          <PixelAvatar unitId="shanks_haki" size={44} animate />
        </div>

        {justAccepted ? (
          <div className="flex items-center justify-center gap-2 bg-[#0f2922] border-2 border-[#10b981] text-[#6ee7b7] font-black text-sm py-3.5 px-4">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{t('تم التثبيت! افتح أيقونة AnimePTD')}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={handlePrimaryInstall}
            disabled={installing}
            className="anime-btn w-full flex items-center justify-center gap-2.5 bg-[#10b981] border-2 border-[#6ee7b7] text-[#052e16] font-black text-lg py-4 px-6 cursor-pointer disabled:opacity-60"
          >
            <Download className="w-6 h-6" />
            <span>{t(installing ? 'جاري التثبيت...' : 'تثبيت اللعبة')}</span>
          </button>
        )}

        {hint && (
          <div className="text-xs font-bold text-[#bae6fd] flex items-center justify-center gap-1.5">
            {isIOS && <Share className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />}
            <span>{hint}</span>
          </div>
        )}
      </main>
    </div>
  );
};
