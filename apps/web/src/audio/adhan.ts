// The words of the adhān, for captions. Arabic is fully vowelled; transliteration and translation follow.
// Pending scholarly review of translation wording (01 principle 6).

export interface Phrase { ar: string; tr: string; en: string }

const takbir: Phrase = { ar: 'اللّٰهُ أَكْبَرُ، اللّٰهُ أَكْبَرُ', tr: 'Allāhu akbar, Allāhu akbar', en: 'God is the Greatest, God is the Greatest' };
const shahada1: Phrase = { ar: 'أَشْهَدُ أَنْ لَا إِلٰهَ إِلَّا اللّٰهُ', tr: 'Ashhadu an lā ilāha illā-llāh', en: 'I bear witness that there is no god but God' };
const shahada2: Phrase = { ar: 'أَشْهَدُ أَنَّ مُحَمَّدًا رَسُولُ اللّٰهِ', tr: 'Ashhadu anna Muḥammadan rasūlu-llāh', en: 'I bear witness that Muḥammad is the Messenger of God' };
const salah: Phrase = { ar: 'حَيَّ عَلَى الصَّلَاةِ', tr: 'Ḥayya ʿala-ṣ-ṣalāh', en: 'Come to prayer' };
const falah: Phrase = { ar: 'حَيَّ عَلَى الْفَلَاحِ', tr: 'Ḥayya ʿala-l-falāḥ', en: 'Come to success' };
const fajr: Phrase = { ar: 'الصَّلَاةُ خَيْرٌ مِنَ النَّوْمِ', tr: 'Aṣ-ṣalātu khayrun mina-n-nawm', en: 'Prayer is better than sleep' };
const tahlil: Phrase = { ar: 'لَا إِلٰهَ إِلَّا اللّٰهُ', tr: 'Lā ilāha illā-llāh', en: 'There is no god but God' };

/** The common (Sunni) adhān, phrase by phrase. The Fajr addition comes after the second "Come to success". */
export function adhanPhrases(isFajr: boolean): Phrase[] {
  return [
    takbir, takbir,
    shahada1, shahada1,
    shahada2, shahada2,
    salah, salah,
    falah, falah,
    ...(isFajr ? [fajr, fajr] : []),
    { ...takbir },
    tahlil,
  ];
}
