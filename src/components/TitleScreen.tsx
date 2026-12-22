import React, { useEffect, useState } from 'react';
import { Maximize2, Minimize2, Play, Sparkles, Swords } from 'lucide-react';
import { PixelAvatar } from './PixelAvatar';

interface TitleScreenProps {
  onStart: () => void;
  onOpenSummon: () => void;
  onSignIn: () => Promise<unknown>;
  authReady: boolean;
  isSignedIn: boolean;
  authEmail: string | null;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onlineTotal: number;
  ownedCount: number;
  totalUnits: number;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
  onOpenSummon,
  onSignIn,
  authReady,
  isSignedIn,
  authEmail,
  isFullscreen = false,
  onToggleFullscreen,
  onlineTotal,
  ownedCount,
  totalUnits,
}) => {
  const [signInPending, setSignInPending] = useState(false);
  const [signInError, setSignInError] = useState(false);

  const handleSignIn = async () => {
    setSignInPending(true);
    setSignInError(false);
    try {
      await onSignIn();
    } catch {
      setSignInError(true);
    } finally {
      setSignInPending(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLElement &&
        e.target.closest('button, a, input, select, textarea, [contenteditable="true"]')
      ) {
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#0b1020] select-none">
      {/* Generated 32-bit pixel anime key art backdrop */}
      <img
        src="/src/assets/images/title_pixel_battle_1797855519829.jpg"
        alt="ساحة قلعة الأنمي بنمط بيكسل"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover pixelated"
      />
      {/* Measured scrim for crisp WCAG AA readability */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#090e1c]/82 via-[#090e1c]/35 to-[#090e1c]/90" />

      <div className="title-shell relative z-10 flex flex-col justify-between h-full max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-6">
        {/* Top quiet line */}
        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm text-slate-200/90 font-semibold">
          <div className="flex items-center gap-2 sm:gap-3">
            <span>السيرفر المباشر</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#f5b935]">{onlineTotal} متصل</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span className="hidden sm:inline">المجموعة</span>
            <span className="hidden sm:inline font-mono tabular-nums text-[#38bdf8]" dir="ltr">
              {ownedCount}/{totalUnits}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {authReady ? isSignedIn ? (
              <span
                className="bg-[#0f2922]/90 border border-[#10b981]/70 text-[#6ee7b7] px-2.5 py-1.5 text-[11px] sm:text-xs font-bold whitespace-nowrap"
                title={authEmail ? `تم تسجيل الدخول عبر ${authEmail}` : 'تم تسجيل الدخول عبر Google'}
              >
                Google · متصل
              </span>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                disabled={signInPending}
                className="anime-btn bg-[#131d36]/90 border border-[#3a4f80] text-slate-100 px-2.5 py-1.5 text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#4285F4" d="M43.6 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.1c-.5 2.7-2 5-4.3 6.5l7 5.4c4.1-3.8 6.4-9.4 6.4-15.9Z" />
                  <path fill="#34A853" d="M24 44c5.8 0 10.7-1.9 14.2-5.1l-7-5.4c-1.9 1.3-4.4 2.2-7.2 2.2-5.5 0-10.2-3.7-11.9-8.7l-7.2 5.6C8.5 39.5 15.7 44 24 44Z" />
                  <path fill="#FBBC05" d="M12.1 27c-.4-1.2-.7-2.5-.7-3.9s.3-2.7.7-3.9l-7.2-5.6A20 20 0 0 0 3 23.1c0 3.2.8 6.3 2.2 9.5l6.9-5.6Z" />
                  <path fill="#EA4335" d="M24 9.5c3.2 0 6 1.1 8.3 3.2l6.2-6.2C34.7 2.9 29.8 1 24 1 15.7 1 8.5 5.5 4.9 13.6l7.2 5.6c1.7-5 6.4-9.7 11.9-9.7Z" />
                </svg>
                <span>{signInPending ? 'جارٍ تسجيل الدخول...' : 'الدخول عبر Google'}</span>
              </button>
            ) : (
              <span className="text-[11px] text-slate-300">جارٍ تحميل الحساب...</span>
            )}
            {onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                className="anime-btn bg-[#131d36]/90 border border-[#38bdf8]/70 text-[#38bdf8] p-1.5 cursor-pointer"
                aria-label={isFullscreen ? 'إنهاء ملء الشاشة' : 'تفعيل ملء الشاشة الأفقي'}
                title={isFullscreen ? 'إنهاء ملء الشاشة' : 'وضع ملء الشاشة الأفقي'}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>
        {signInError && (
          <p role="alert" className="absolute top-12 right-4 left-4 text-center text-xs font-bold text-red-200">
            تعذّر إكمال تسجيل الدخول حالياً
          </p>
        )}

        {/* Centerpiece Title Lockup in calm negative space */}
        <div className="flex flex-col items-center text-center my-auto pb-1 sm:pb-4">
          {/* Custom inline SVG anime crest emblem */}
          <svg
            viewBox="0 0 120 64"
            className="title-crest w-20 h-11 sm:w-28 sm:h-16 mb-1 sm:mb-2 drop-shadow-[0_4px_0_#070b17]"
            aria-hidden="true"
          >
            <polygon points="60,4 74,24 114,26 82,40 90,60 60,46 30,60 38,40 6,26 46,24" fill="#f5b935" stroke="#090d1a" strokeWidth="4" />
            <polygon points="60,12 68,26 94,28 73,37 78,50 60,41 42,50 47,37 26,28 52,26" fill="#38bdf8" stroke="#090d1a" strokeWidth="2.5" />
            <rect x="55" y="25" width="10" height="10" fill="#ffffff" />
          </svg>

          <h1
            className="title-heading text-3xl sm:text-6xl font-black tracking-tight text-white drop-shadow-[0_5px_0_#090d1a]"
            style={{ textWrap: 'balance' }}
          >
            أنمي بيكسل <span className="text-[#f5b935]">تاور ديفنس</span>
          </h1>
          <p
            className="title-subtitle mt-1.5 sm:mt-3 text-xs sm:text-lg font-bold text-slate-100 max-w-xl"
            style={{ textShadow: '0 2px 10px rgba(5,8,18,0.95), 0 2px 0 #090d1a' }}
          >
            استدعِ أبطال أشهر الأنميات والأركات كل 5 دقائق، طوّر تحولاتهم المستقلة، واهزم زعماء كل مود
          </p>

          {/* Hero Pixel Squad Showcase */}
          <div className="title-squad flex items-end justify-center gap-2 sm:gap-5 mt-3 mb-4 sm:mt-6 sm:mb-7">
            <div className="animate-float-slow" style={{ animationDelay: '0s' }}>
              <PixelAvatar unitId="goku_ui" size={50} animate />
            </div>
            <div className="animate-float-slow" style={{ animationDelay: '0.4s' }}>
              <PixelAvatar unitId="naruto_so6p" size={50} animate />
            </div>
            <div className="animate-float-slow" style={{ animationDelay: '0.8s' }}>
              <PixelAvatar unitId="luffy_g5" size={58} animate />
            </div>
            <div className="animate-float-slow" style={{ animationDelay: '1.2s' }}>
              <PixelAvatar unitId="gojo_hollow" size={50} animate />
            </div>
            <div className="animate-float-slow" style={{ animationDelay: '1.6s' }}>
              <PixelAvatar unitId="ichigo_bankai" size={50} animate />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="title-cta anime-btn flex items-center gap-2.5 bg-[#f5b935] text-[#090d1a] font-black text-base sm:text-lg px-7 sm:px-9 py-2.5 sm:py-3.5 border-2 border-[#fef08a] cursor-pointer whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>ابدأ اللعب</span>
            </button>

            <button
              type="button"
              onClick={onOpenSummon}
              className="title-cta anime-btn flex items-center gap-2 bg-[#16213e] text-[#38bdf8] font-bold text-sm sm:text-base px-5 sm:px-6 py-2.5 sm:py-3.5 border-2 border-[#38bdf8] cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              <span>منطقة الاستدعاء</span>
            </button>
          </div>
        </div>

        {/* Bottom quiet control hint */}
        <div className="title-footer flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-[11px] sm:text-sm text-slate-300 font-medium">
          <span className="inline-flex items-center gap-1.5">
            <Swords className="w-3.5 h-3.5 text-[#f5b935]" />
            4 مودات ببوسات مختلفة
          </span>
          <span aria-hidden="true">·</span>
          <span>{totalUnits} شخصية وتحول مستقل</span>
          <span aria-hidden="true">·</span>
          <span className="hidden sm:inline">Enter أو Space للبدء · [1-6] لنشر الوحدات · P للإيقاف</span>
          <span className="sm:hidden">وضع أفقي وملء الشاشة</span>
        </div>
      </div>
    </div>
  );
};

