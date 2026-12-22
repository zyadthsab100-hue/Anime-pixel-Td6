import React, { useEffect, useState } from 'react';
import { LogIn, Maximize2, Minimize2, Play, Sparkles, Swords, X } from 'lucide-react';
import { PixelAvatar } from './PixelAvatar';

interface TitleScreenProps {
  onStart: () => void;
  onOpenSummon: () => void;
  onSignIn: (email: string, password: string, createAccount: boolean) => Promise<unknown>;
  onSignInWithGoogle: () => Promise<unknown>;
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
  onSignInWithGoogle,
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
  const [showSignIn, setShowSignIn] = useState(false);
  const [createAccount, setCreateAccount] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSignIn = async (signIn: () => Promise<unknown>) => {
    setSignInPending(true);
    setSignInError(false);
    try {
      await signIn();
      setShowSignIn(false);
    } catch {
      setSignInError(true);
    } finally {
      setSignInPending(false);
    }
  };

  const handleEmailSignIn = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleSignIn(() => onSignIn(email, password, createAccount));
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
                title={authEmail ? `تم تسجيل الدخول عبر ${authEmail}` : 'تم تسجيل الدخول'}
              >
                حساب · متصل
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSignInError(false);
                    setShowSignIn(true);
                  }}
                  className="anime-btn bg-[#131d36]/90 border border-[#3a4f80] text-slate-100 px-2.5 py-1.5 text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>دخول بالبريد</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignIn(onSignInWithGoogle)}
                  disabled={signInPending}
                  className="anime-btn bg-[#131d36]/90 border border-[#3a4f80] text-slate-100 px-2.5 py-1.5 text-[11px] sm:text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  Google
                </button>
              </div>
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

        {showSignIn && (
          <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#050914]/85 p-4">
            <form
              onSubmit={handleEmailSignIn}
              className="relative w-full max-w-sm border-2 border-[#3a4f80] bg-[#10182d] p-5 text-right shadow-[0_8px_0_#070b17]"
              dir="rtl"
            >
              <button
                type="button"
                onClick={() => setShowSignIn(false)}
                className="absolute left-3 top-3 p-1 text-slate-300 hover:text-white"
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
              <h2 className="mb-1 text-xl font-black text-white">
                {createAccount ? 'إنشاء حساب' : 'تسجيل الدخول'}
              </h2>
              <p className="mb-4 text-xs text-slate-300">
                {createAccount
                  ? 'تسجيل مباشر دون متصفح. سيصلك رابط تحقق لتفعيل المزامنة السحابية.'
                  : 'تسجيل مباشر بالبريد وكلمة المرور دون فتح المتصفح'}
              </p>
              <label className="mb-3 block text-xs font-bold text-slate-200">
                البريد الإلكتروني
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="mt-1 w-full border border-[#3a4f80] bg-[#080e1e] px-3 py-2 text-sm text-white outline-none focus:border-[#38bdf8]"
                  dir="ltr"
                />
              </label>
              <label className="mb-4 block text-xs font-bold text-slate-200">
                كلمة المرور
                <input
                  type="password"
                  autoComplete={createAccount ? 'new-password' : 'current-password'}
                  minLength={6}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-1 w-full border border-[#3a4f80] bg-[#080e1e] px-3 py-2 text-sm text-white outline-none focus:border-[#38bdf8]"
                  dir="ltr"
                />
              </label>
              {signInError && (
                <p role="alert" className="mb-3 text-xs font-bold text-red-200">
                  تعذّر تسجيل الدخول. تحقق من البريد وكلمة المرور أو جرّب إنشاء حساب.
                </p>
              )}
              <button
                type="submit"
                disabled={signInPending}
                className="anime-btn w-full border border-[#fef08a] bg-[#f5b935] px-4 py-2 font-black text-[#090d1a] disabled:opacity-60"
              >
                {signInPending ? 'جارٍ المعالجة...' : createAccount ? 'إنشاء الحساب' : 'دخول'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreateAccount((current) => !current);
                  setSignInError(false);
                }}
                className="mt-3 w-full text-center text-xs font-bold text-[#7dd3fc] hover:text-white"
              >
                {createAccount ? 'لديك حساب؟ سجّل الدخول' : 'ليس لديك حساب؟ أنشئ حساباً'}
              </button>
            </form>
          </div>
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

