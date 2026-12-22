import React, { useState } from 'react';
import { CheckCircle2, Download, Maximize2, Minimize2, Share, X } from 'lucide-react';
import { useLanguage } from '../i18n';

interface PlayStoreModalProps {
  onClose: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isFullscreen: boolean;
  onInstall: () => Promise<boolean>;
  onToggleFullscreen: () => Promise<void>;
}

export const PlayStoreModal: React.FC<PlayStoreModalProps> = ({
  onClose,
  isInstallable,
  isInstalled,
  isIOS,
  isFullscreen,
  onInstall,
  onToggleFullscreen,
}) => {
  const { t } = useLanguage();
  const [hint, setHint] = useState<string | null>(null);

  const handleInstall = async () => {
    setHint(null);
    if (isInstallable) {
      await onInstall();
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
      className="fixed inset-0 z-50 bg-[#050812]/88 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('تثبيت اللعبة')}
    >
      <div className="anime-frame-gold max-w-sm w-full p-6 space-y-5 text-center">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-black text-white">{t('تثبيت اللعبة')}</h2>
          <button
            type="button"
            onClick={onClose}
            className="anime-btn p-1.5 bg-[#1a2440] border border-[#2c3b62] text-white cursor-pointer"
            aria-label={t('إغلاق')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isInstalled ? (
          <div className="flex items-center justify-center gap-2 bg-[#0f2922] border-2 border-[#10b981] text-[#6ee7b7] font-black text-sm py-3.5 px-4">
            <CheckCircle2 className="w-5 h-5" />
            <span>{t('اللعبة مثبّتة بالفعل')}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleInstall}
            className="anime-btn w-full flex items-center justify-center gap-2.5 bg-[#10b981] border-2 border-[#6ee7b7] text-[#052e16] font-black text-lg py-4 px-6 cursor-pointer"
          >
            <Download className="w-6 h-6" />
            <span>{t('تثبيت اللعبة')}</span>
          </button>
        )}

        {hint && (
          <div className="text-xs font-bold text-[#bae6fd] flex items-center justify-center gap-1.5">
            {isIOS && <Share className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />}
            <span>{hint}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="anime-btn flex items-center gap-2 bg-[#16213e] border border-[#38bdf8]/70 text-[#38bdf8] text-xs font-bold px-4 py-2 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{t(isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة')}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="anime-btn bg-[#1e2947] text-white text-xs font-bold px-5 py-2 border border-[#3b4f82] cursor-pointer"
          >
            {t('إغلاق')}
          </button>
        </div>
      </div>
    </div>
  );
};
