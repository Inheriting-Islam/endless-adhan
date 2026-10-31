// Interface strings. English and Arabic at launch (02 §12); more languages in Release 2.
// Arabic wording pending native review.

export type Lang = 'en' | 'ar';

const S = {
  en: {
    wordmark: 'The Endless Adhān',
    opening: 'As the sun moves, the prayer times move with it. Watch them begin, masjid by masjid, on the Earth as it is right now.',
    listen: 'Listen', stop: 'Stop', enter: 'Enter without sound',
    now: 'Now', next: 'Your next prayer',
    counter: 'mapped masjids entering their prayer time now',
    howCount: 'How we count', qibla: 'Qibla', coverage: 'Coverage', how: 'What am I looking at?', share: 'Share this moment', dayArt: 'A day of prayer',
    lang: 'العربية', returnNow: 'Return to now', search: 'Find a city or masjid', from: 'from Inheriting Islam', learn: 'Learn to recite the adhān and the Qur’an: free classes', nextOne: 'Listen to the next one?', screenOffer: 'Put this on your masjid’s screen, free', screenFoot: 'Free for every masjid', waiting: 'Waiting for the next prayer time…',
    listenHere: 'Listen here', orbit: 'Back to orbit',
    sample: 'Sample voice, not this masjid’s own muezzin', own: 'This masjid’s muezzin',
    began: (p: string) => `Calculated ${p} began`, inTime: (p: string, h: number, m: number) => `${p} in ${h ? `${h}h ` : ''}${m}m`,
    prayers: ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'],
    ramadan: ['Fajr · end of suḥūr', 'Dhuhr', 'Asr', 'Maghrib · iftar', 'Isha'],
    ramadanChip: 'Ramadan · calculated times',
  },
  ar: {
    wordmark: 'الأذان الذي لا ينقطع',
    opening: 'مع حركة الشمس تتحرّك أوقاتُ الصلاة. شاهِدها تدخل مسجدًا بعد مسجد، على الأرض كما هي الآن.',
    listen: 'استمع', stop: 'إيقاف', enter: 'الدخول دون صوت',
    now: 'الآن', next: 'صلاتك القادمة',
    counter: 'عددُ المساجد على الخريطة التي يدخل وقتُ صلاتها الآن',
    howCount: 'كيف نعدّ', qibla: 'القبلة', coverage: 'التغطية', how: 'ما الذي أراه؟', share: 'شارك هذه اللحظة', dayArt: 'يومٌ من الصلاة',
    lang: 'English', returnNow: 'العودة إلى الآن', search: 'ابحث عن مدينة أو مسجد', from: 'من Inheriting Islam', learn: 'تعلّم الأذان وتلاوة القرآن: دروس مجانية', nextOne: 'الاستماع إلى الأذان التالي؟', screenOffer: 'اعرضه على شاشة مسجدك مجانًا', screenFoot: 'مجاني لكل مسجد', waiting: 'في انتظار دخول وقت الصلاة التالية…',
    listenHere: 'استمع هنا', orbit: 'العودة إلى المدار',
    sample: 'صوتٌ نموذجي، وليس مؤذّنَ هذا المسجد', own: 'مؤذّن هذا المسجد',
    began: (p: string) => `دخل وقتُ ${p} المحسوب`, inTime: (p: string, h: number, m: number) => `${p} بعد ${h ? `${h} س ` : ''}${m} د`,
    prayers: ['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء'],
    ramadan: ['الفجر · نهاية السحور', 'الظهر', 'العصر', 'المغرب · الإفطار', 'العشاء'],
    ramadanChip: 'رمضان · أوقات محسوبة',
  },
};

export let lang: Lang = (() => {
  try {
    const saved = localStorage.getItem('ea.lang');
    if (saved === 'ar' || saved === 'en') return saved;
  } catch { /* storage unavailable */ }
  return navigator.language?.startsWith('ar') ? 'ar' : 'en';
})();

export const t = () => S[lang];
export let ramadanView = false;
export const setRamadanView = (v: boolean) => (ramadanView = v);
export const pn = (p: number) => (ramadanView ? S[lang].ramadan[p] : S[lang].prayers[p]) ?? '';
export const num = (n: number) => n.toLocaleString(lang === 'ar' ? 'ar-u-nu-arab' : undefined);

const STATIC: [string, keyof typeof S.en][] = [
  ['wordmark', 'wordmark'], ['howCount', 'howCount'], ['qiblaToggle', 'qibla'], ['coverageToggle', 'coverage'],
  ['howToggle', 'how'], ['shareBtn', 'share'], ['dayArtBtn', 'dayArt'], ['langBtn', 'lang'], ['returnNow', 'returnNow'], ['openingEnter', 'enter'],
  ['mListen', 'listenHere'], ['mOrbit', 'orbit'], ['counterLabel', 'counter'],
];

export function applyLang(l: Lang) {
  lang = l;
  try { localStorage.setItem('ea.lang', l); } catch { /* */ }
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  for (const [id, k] of STATIC) {
    const el = document.getElementById(id);
    if (el) el.textContent = S[l][k] as string;
  }
  document.getElementById('langBtn')!.lang = l === 'ar' ? 'en' : 'ar';
  const line = document.querySelector('.opening-line');
  if (line) line.textContent = S[l].opening;
  const ol = document.querySelector('#openingListen span');
  if (ol) ol.textContent = S[l].listen;
  const h2 = document.querySelector('#ticker h2');
  if (h2) h2.textContent = S[l].now;
  const eb = document.querySelector('#nextCard .eyebrow');
  if (eb) eb.textContent = S[l].next;
  document.title = l === 'ar' ? 'الأذان الذي لا ينقطع' : 'The Endless Adhān';
  const lt = document.getElementById('listenText');
  if (lt && !document.querySelector('.listen.playing')) lt.textContent = S[l].listen;
  const fr = document.getElementById('fromII');
  if (fr) fr.textContent = S[l].from;
  const si = document.getElementById('searchInput') as HTMLInputElement | null;
  if (si) si.placeholder = S[l].search;
}
