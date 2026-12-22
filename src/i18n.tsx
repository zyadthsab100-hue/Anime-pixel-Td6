import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Languages } from 'lucide-react';

export type Language = 'ar' | 'en';

const translations: Record<string, string> = {
  'السيرفر المباشر': 'Live server',
  'متصل': 'online',
  'المجموعة': 'Collection',
  'تثبيت على الهاتف': 'Install on phone',
  'إنهاء ملء الشاشة': 'Exit fullscreen',
  'تفعيل ملء الشاشة الأفقي': 'Enable landscape fullscreen',
  'وضع ملء الشاشة الأفقي': 'Landscape fullscreen',
  'أنمي بيكسل': 'Anime Pixel',
  'تاور ديفنس': 'Tower Defense',
  'استدعِ أبطال أشهر الأنميات والأركات كل 5 دقائق، طوّر تحولاتهم المستقلة، واهزم زعماء كل مود':
    'Summon heroes from popular anime every 5 minutes, unlock their transformations, and defeat each mode’s bosses.',
  'ابدأ اللعب': 'Start playing',
  'منطقة الاستدعاء': 'Summon',
  '4 مودات ببوسات مختلفة': '4 modes with unique bosses',
  'شخصية وتحول مستقل': 'characters and independent transformations',
  'Enter أو Space للبدء · [1-6] لنشر الوحدات · P للإيقاف': 'Press Enter or Space to start · [1-6] to deploy units · P to pause',
  'وضع أفقي وملء الشاشة': 'Landscape fullscreen recommended',
  'اختر مود القتال والبوسات': 'Choose a battle mode',
  'كل مود يمتلك خريطة بيكسل خاصة، صعوبة متدرجة، وزعماء مختلفين تماماً.':
    'Each mode has a unique pixel map, increasing difficulty, and its own bosses.',
  'أعلى موجة': 'Best wave',
  'الانتصارات': 'Wins',
  'الفريق': 'Team',
  'موجات لا نهائية': 'Infinite waves',
  'حياة القاعدة': 'Base lives',
  'زعماء هذا المود': 'Mode bosses',
  'عملة': 'coins',
  'شظية': 'shards',
  'العب': 'Play',
  'السيرفرات': 'Servers',
  'الإعدادات': 'Settings',
  'المودات': 'Modes',
  'الاستدعاء': 'Summon',
  'الترقيات': 'Upgrades',
  'الدليل': 'Index',
  'تثبيت': 'Install',
  'وقت تجدد بانر الاستدعاء': 'Time until the summon banner refreshes',
  'تثبيت اللعبة على الهاتف': 'Install the game on your phone',
  'خروج': 'Sign out',
  'دخول': 'Sign in',
  'لا يوجد اتصال بالإنترنت — اللعب مستمر محلياً وسيُحفظ تلقائياً عند العودة':
    'You are offline — play continues locally and will sync when you reconnect.',
  'يتغير البانر كل 5 دقائق': 'Banner changes every 5 minutes',
  'التغيير القادم خلال': 'Next refresh in',
  'نسب الحصول في البانر (الندرات العالية صعبة الحصول)': 'Banner drop rates (higher rarities are harder to get)',
  'ضمان ميثيك/سيكرت كل': 'Mythic/Secret guaranteed every',
  'مملوكة': 'Owned',
  'تحول مستقل': 'Transformation',
  'أساسية': 'Base form',
  'شخصيات عادية': 'Common units',
  'نسبة الظهور': 'Drop rate',
  'رصيد الجواهر:': 'Gem balance:',
  'استدعاء ×1': 'Summon ×1',
  'استدعاء ×10': 'Summon ×10',
  'نتائج الاستدعاء': 'Summon results',
  'كل تحول يُحسب شخصية مستقلة وتُضاف فوراً إلى مخزونك': 'Each transformation counts as a separate unit and is added to your collection.',
  'إغلاق النتائج': 'Close results',
  'ضمان': 'Pity',
  'شخصية جديدة!': 'New unit!',
  'نسخة إضافية (+1)': 'Extra copy (+1)',
  'استدعاء ×10 مجدداً': 'Summon ×10 again',
  'إغلاق': 'Close',
  'دليل الأنمي والأركات والتحولات': 'Anime, arcs, and transformations index',
  'الشخصيات والترقيات المتقدمة': 'Units and advanced upgrades',
  'كل الأنميات': 'All anime',
  'كل الندرات': 'All rarities',
  'مُجهَّز': 'Equipped',
  'غير مملوكة': 'Not owned',
  'الضرر': 'Damage',
  'المدى': 'Range',
  'السرعة': 'Speed',
  'التكلفة': 'Cost',
  'السمة الحالية: ': 'Current trait: ',
  'بدون سمة': 'No trait',
  'نسخ:': 'Copies:',
  'سلسلة التحولات (كل تحول شخصية مستقلة)': 'Transformation chain (each form is a separate unit)',
  'إضافة إلى فريق القتال': 'Add to battle team',
  'أقصى مستوى': 'Max level',
  'مكتمل': 'Complete',
  'مفتوح': 'Unlocked',

  'تبديل سرعة اللعب': 'Toggle game speed',
  'تشغيل الصوت': 'Turn sound on',
  'كتم الصوت': 'Mute sound',
  'إيقاف مؤقت': 'Pause',
  'إعادة المباراة': 'Restart match',
  'أقصى تطوير': 'Max upgrade',
  'بيع الوحدة': 'Sell unit',
  'انتصار أسطوري!': 'Legendary victory!',
  'سقطت القاعدة': 'Base defeated',
  'الموجة': 'Wave',
  'القتلى': 'Kills',
  'الزمن': 'Time',
  'متابعة': 'Resume',
  'العب مجدداً': 'Play again',
  'العودة للقائمة': 'Back to menu',
  'أدر الهاتف للوضع الأفقي': 'Rotate your phone to landscape',
  'تثبيت اللعبة': 'Install game',
  'اللعبة مثبّتة بالفعل': 'Game already installed',
  'متصل بالسيرفر المباشر': 'Connected to live server',
  'جاري إعادة الاتصال...': 'Reconnecting...',
  'جاري المزامنة...': 'Syncing...',
  'حسابك محفوظ للأبد': 'Your account is backed up',
  'لوحة الصدارة العالمية': 'Global leaderboard',
  'تحديث': 'Refresh',
  'اسم اللاعب': 'Player name',
  'إدارة اللغة واسم اللاعب.': 'Manage your language and player name.',
  'لغة اللعبة': 'Game language',
  'اختر لغة العرض واتجاه الواجهة.': 'Choose the display language and interface direction.',
  'يمكنك تغيير اسمك مرة واحدة كل 7 أيام.': 'You can change your name once every 7 days.',
  'حفظ الاسم': 'Save name',
  'تغيير الاسم متاح الآن.': 'Name changes are available now.',
  'يمكنك تغيير الاسم مجدداً في': 'You can change your name again on',
  'حفظ': 'Save',
  'رسالة الدردشة': 'Chat message',
  'إرسال': 'Send',
  'انتصار': 'Victory',
  'هزيمة': 'Defeat',
  'سحبة': 'summons',
  'مذبح الاستدعاء بنمط بيكسل': 'Pixel summon altar',
  'منطقة Summon Unit': 'Summon units',
  'ضمان الميثيك / السيكرت (Hard Pity)': 'Mythic / Secret guarantee (Hard Pity)',
  'دخول بحساب Google': 'Sign in with Google',
  'الصعوبة': 'Difficulty',
  'أرك القصة': 'Story Arc',
  'غارة البوسات': 'Boss Raid',
  'الوضع اللانهائي': 'Infinite Mode',
  'وضع الكابوس': 'Nightmare Mode',
  'متوسط': 'Normal',
  'صعب': 'Hard',
  'متصاعد': 'Scaling',
  'مستحيل': 'Extreme',
  'معركة المعبد الأخضر — طريق البداية وصعود الأساطير': 'Green Temple Battle — the beginning and rise of legends',
  'بوابة شيبويا القرمزية — ثلاث زعماء أسطوريين متتاليين': 'Crimson Shibuya Gate — three legendary bosses in a row',
  'سهول الأرواح النجمية — موجات لا تنتهي وزعيم كل 5 موجات': 'Astral Spirit Plains — endless waves and a boss every 5 waves',
  'بوابة العالم السفلي البركاني — للتشكيلات المتطورة فقط': 'Volcanic Underworld Gate — for advanced teams only',
  'فريزا الذهبي': 'Golden Frieza',
  'الإمبراطور كايدو': 'Emperor Kaido',
  'مادارا الحكيم': 'Sage Madara',
  'سوكونا الغاضب': 'Furious Sukuna',
  'آيزن الهوغيو': 'Hogyoku Aizen',
  'بين (الرينيجان)': 'Pain (Rinnegan)',
  'برولي الأسطوري': 'Legendary Broly',
  'أكازا القمر الثالث': 'Akaza, Upper Rank Three',
  'موزان القمر الأحمر': 'Muzan, Red Moon',
  'ملك الكابوس المظلم': 'Dark Nightmare King',
  'لا توجد شخصيات مطابقة للتصفية الحالية. جرّب منطقة الاستدعاء للحصول على شخصيات جديدة!':
    'No units match these filters. Try summoning to get new units!',
  'تصفية حسب الأنمي': 'Filter by anime',
  'تصفية حسب الندرة': 'Filter by rarity',
  'التأثير:': 'Effect:',
  'ترقية مستوى': 'Upgrade level',
  'تدوير السمة (Reroll)': 'Reroll trait',
  'المتاح:': 'Available:',
  'رفع النجوم': 'Raise stars',
  'نسخة إضافية': 'extra copies',
  'فتح التحول كشخصية مستقلة:': 'Unlock transformation as a separate unit:',
  'مُجهَّز في الفريق (إزالة)': 'Equipped in team (remove)',
  'هذه الشخصية غير مملوكة بعد — يمكنك الحصول عليها عبر منطقة الاستدعاء أو بفتح تحول الشخصية السابقة.':
    'You do not own this unit yet. Summon it or unlock it by transforming the previous form.',
  'اضغط قائمة المتصفح (⋮) ثم «تثبيت التطبيق»': 'Open the browser menu (⋮), then choose “Install app”.',
  'اضغط «مشاركة» ثم «إضافة إلى الشاشة الرئيسية»': 'Tap “Share”, then “Add to Home Screen”.',
  'أنمي بيكسل تاور ديفنس': 'Anime Pixel Tower Defense',
  'تم التثبيت! افتح أيقونة AnimePTD': 'Installed! Open the AnimePTD icon.',
  'جاري التثبيت...': 'Installing...',
  'ملء الشاشة': 'Fullscreen',
  'موجة': 'waves',
  'موجات': 'waves',
  'عودة': 'Exit',
  'عادي': 'Common',
  'نادر': 'Rare',
  'ملحمي': 'Epic',
  'أسطوري': 'Legendary',
  'ميثيك': 'Mythic',
  'سيكرت': 'Secret',
  'دراغون بول': 'Dragon Ball',
  'ناروتو شيبودن': 'Naruto Shippuden',
  'ون بيس': 'One Piece',
  'جوجوتسو كايسن': 'Jujutsu Kaisen',
  'بليتش': 'Bleach',
  'قاتل الشياطين': 'Demon Slayer',
  'سريع': 'Swift',
  'جبار': 'Mighty',
  'قناص': 'Sniper',
  'ثروة': 'Fortune',
  'عملاق': 'Titan',
  'سرعة إلهية': 'Godspeed',
  'الملك الأعلى': 'Supreme Monarch',
  'تعزيز الطاقة': 'Energy Boost',
  'تقنية الأرك': 'Arc Technique',
  'إطلاق الهالة': 'Aura Release',
  'القوة القصوى': 'Maximum Power',
  'الوحدات': 'Units',
  'ساحة قلعة الأنمي بنمط بيكسل': 'Anime castle arena in pixel art',
  'مدينة الأنمي بنمط بيكسل': 'Anime city in pixel art',
  'الحد الأقصى للفريق هو': 'The team limit is',
  'يجب إبقاء بطل واحد على الأقل في الفريق': 'At least one unit must remain on the team.',
  'شخصيات': 'units',
  'تجدد البانر! متاح الآن:': 'Banner refreshed! Now available:',
  'تم رفع نجوم': 'Raised stars for',
  'إلى': 'to',
  'حصلت على سمة:': 'Trait acquired:',
  'تم فتح التحول كشخصية مستقلة:': 'Unlocked transformation as a separate unit:',
  'تم الانتقال إلى السيرفر بنجاح': 'Joined the server.',
  'تم تحديث الاسم إلى': 'Name updated to',
  'تعذّر إكمال تسجيل الدخول حالياً': 'Could not complete sign-in right now.',
  'مستدعٍ جديد': 'New Summoner',
  'مستخدم': 'User',
  'من أصل': 'of',
  'شخصية': 'units',
  'كل تحول محسوب كشخصية مستقلة بالكامل.': 'Each transformation counts as a separate unit.',
  'اختر حتى': 'Choose up to',
  'أبطال لفريقك': 'heroes for your team',
  'طوّر المستوى، النجوم، السمات، أو افتح التحول المستقل.':
    'upgrade levels, stars, and traits, or unlock transformations.',
  'اللاعب': 'Player',
  'أرك ': 'Arc ',
  'سيرفرات اللاعبين ولوحة الصدارة': 'Player servers and leaderboard',
  'اتصال مباشر عبر WebSocket · لوحة صدارة عالمية شاملة · سجل جولات محفوظ في السحابة للأبد.':
    'Live WebSocket connection · global leaderboard · match history saved to the cloud.',
  'سجّل مرة واحدة واحفظ للأبد': 'Sign in once to save your progress',
  'سجّل دخولك مرة واحدة فقط بحساب Google — تبقى جلستك وأبطالك وكل جولاتك محفوظة للأبد تلقائياً بدون الحاجة لتسجيل الدخول مجدداً.':
    'Sign in once with Google to keep your session, units, and match history saved across devices.',
  'متصل الآن': 'Online now',
  'ترتيبك الحالي:': 'Your current rank:',
  'لاعب': 'players',
  'عرض': 'Showing',
  'لاعب مسجل': 'registered players',
  'لا توجد نتائج مطابقة لهذا الفلتر بعد — العب جولة لتسجل أول رقم!':
    'No results match this filter yet. Play a round to get on the leaderboard!',
  'فوز': 'Wins',
  'أنت': 'You',
  'انتصارات': 'Wins',
  'جولة': 'rounds',
  'بطل': 'units',
  'اكتب رسالة للاعبي السيرفر...': 'Message the server...',
  'كل جولة تلعبها محفوظة تلقائياً في حسابك على السحابة للأبد.':
    'Every round is automatically saved to your cloud account.',
  'الجولات محفوظة على هذا الجهاز — سجّل دخولك بحساب Google لحفظها للأبد على كل أجهزتك.':
    'Rounds are saved on this device. Sign in with Google to sync them across your devices.',
  'لم تلعب أي جولة بعد — ابدأ معركة من قسم المودات وسيُحفظ سجل كل جولة ومكافآتها هنا للأبد!':
    'No rounds played yet. Start a battle from Modes to save your history and rewards here.',
  'قتل': 'kills',
  'جوهرة': 'gems',
  'الأعداء': 'Enemies',
  'ين': '¥',
  'ابدأ الموجة': 'Start wave',
  'المستوى': 'Level',
  'إغلاق لوحة الوحدة': 'Close unit panel',
  'ضرر': 'Damage',
  'مدى': 'Range',
  'الأول': 'First',
  'الأقوى': 'Strongest',
  'الأقرب': 'Closest',
  'المكافآت:': 'Rewards:',
  'تدوير سمة': 'trait rerolls',
  'لأفضل تجربة قتال ورؤية واضحة للساحة والشخصيات، يُفضّل اللعب بالوضع الأفقي وملء الشاشة':
    'For the best battle experience and visibility, landscape fullscreen is recommended.',
};

const translationEntries = Object.entries(translations).sort(
  ([a], [b]) => b.length - a.length
);

interface LanguageContextValue {
  language: Language;
  toggleLanguage: () => void;
  t: (text: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    if (typeof window === 'undefined') return 'ar';
    return window.localStorage.getItem('anime_pixel_td_language') === 'en' ? 'en' : 'ar';
  });

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.title = language === 'ar'
      ? 'أنمي بيكسل تاور ديفنس — Anime Pixel TD'
      : 'Anime Pixel Tower Defense — Anime Pixel TD';
    window.localStorage.setItem('anime_pixel_td_language', language);
  }, [language]);

  const value = useMemo<LanguageContextValue>(() => ({
    language,
    toggleLanguage: () => setLanguage((current) => current === 'ar' ? 'en' : 'ar'),
    t: (text) => {
      if (language === 'ar') return text;
      const exact = translations[text];
      if (exact) return exact;
      return translationEntries.reduce(
        (translated, [source, target]) => translated.replaceAll(source, target),
        text
      );
    },
  }), [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used inside LanguageProvider');
  return context;
}

export function LanguageToggle() {
  const { language, toggleLanguage } = useLanguage();

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      className="anime-btn inline-flex items-center gap-1.5 bg-[#16213e] border border-[#38bdf8]/70 text-[#bae6fd] px-2.5 py-1.5 text-xs font-black cursor-pointer whitespace-nowrap"
      aria-label={language === 'ar' ? 'Switch language to English' : 'تغيير اللغة إلى العربية'}
      title={language === 'ar' ? 'Switch language to English' : 'تغيير اللغة إلى العربية'}
    >
      <Languages className="w-3.5 h-3.5" />
      {language === 'ar' ? 'EN' : 'عربي'}
    </button>
  );
}
