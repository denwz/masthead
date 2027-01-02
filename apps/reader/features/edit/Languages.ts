export type Language = {
  /** The first part of a language tag. */
  tag: string;
  name: string;
  /** Its name in the language itself, by which its readers find it. */
  ownName: string;
};

/**
 * The languages a reader can say a source is in (docs/specs/017-add-your-own-sources.md, item 5), by English name.
 * Hermes can't name languages itself. A language that isn't here works too, without a name.
 */
export const languages: readonly Language[] = [
  { tag: "af", name: "Afrikaans", ownName: "Afrikaans" },
  { tag: "sq", name: "Albanian", ownName: "Shqip" },
  { tag: "am", name: "Amharic", ownName: "አማርኛ" },
  { tag: "ar", name: "Arabic", ownName: "العربية" },
  { tag: "hy", name: "Armenian", ownName: "Հայերեն" },
  { tag: "az", name: "Azerbaijani", ownName: "Azərbaycanca" },
  { tag: "eu", name: "Basque", ownName: "Euskara" },
  { tag: "be", name: "Belarusian", ownName: "Беларуская" },
  { tag: "bn", name: "Bengali", ownName: "বাংলা" },
  { tag: "bs", name: "Bosnian", ownName: "Bosanski" },
  { tag: "bg", name: "Bulgarian", ownName: "Български" },
  { tag: "my", name: "Burmese", ownName: "မြန်မာ" },
  { tag: "ca", name: "Catalan", ownName: "Català" },
  { tag: "zh", name: "Chinese", ownName: "中文" },
  { tag: "hr", name: "Croatian", ownName: "Hrvatski" },
  { tag: "cs", name: "Czech", ownName: "Čeština" },
  { tag: "da", name: "Danish", ownName: "Dansk" },
  { tag: "nl", name: "Dutch", ownName: "Nederlands" },
  { tag: "en", name: "English", ownName: "English" },
  { tag: "eo", name: "Esperanto", ownName: "Esperanto" },
  { tag: "et", name: "Estonian", ownName: "Eesti" },
  { tag: "fil", name: "Filipino", ownName: "Filipino" },
  { tag: "fi", name: "Finnish", ownName: "Suomi" },
  { tag: "fr", name: "French", ownName: "Français" },
  { tag: "fy", name: "Frisian", ownName: "Frysk" },
  { tag: "gl", name: "Galician", ownName: "Galego" },
  { tag: "ka", name: "Georgian", ownName: "ქართული" },
  { tag: "de", name: "German", ownName: "Deutsch" },
  { tag: "el", name: "Greek", ownName: "Ελληνικά" },
  { tag: "gu", name: "Gujarati", ownName: "ગુજરાતી" },
  { tag: "ha", name: "Hausa", ownName: "Hausa" },
  { tag: "he", name: "Hebrew", ownName: "עברית" },
  { tag: "hi", name: "Hindi", ownName: "हिन्दी" },
  { tag: "hu", name: "Hungarian", ownName: "Magyar" },
  { tag: "is", name: "Icelandic", ownName: "Íslenska" },
  { tag: "id", name: "Indonesian", ownName: "Bahasa Indonesia" },
  { tag: "ga", name: "Irish", ownName: "Gaeilge" },
  { tag: "it", name: "Italian", ownName: "Italiano" },
  { tag: "ja", name: "Japanese", ownName: "日本語" },
  { tag: "kab", name: "Kabyle", ownName: "Taqbaylit" },
  { tag: "kn", name: "Kannada", ownName: "ಕನ್ನಡ" },
  { tag: "kk", name: "Kazakh", ownName: "Қазақша" },
  { tag: "km", name: "Khmer", ownName: "ខ្មែរ" },
  { tag: "ko", name: "Korean", ownName: "한국어" },
  { tag: "ku", name: "Kurdish", ownName: "Kurdî" },
  { tag: "ckb", name: "Kurdish, Sorani", ownName: "کوردی" },
  { tag: "ky", name: "Kyrgyz", ownName: "Кыргызча" },
  { tag: "lo", name: "Lao", ownName: "ລາວ" },
  { tag: "lv", name: "Latvian", ownName: "Latviešu" },
  { tag: "lt", name: "Lithuanian", ownName: "Lietuvių" },
  { tag: "lb", name: "Luxembourgish", ownName: "Lëtzebuergesch" },
  { tag: "mk", name: "Macedonian", ownName: "Македонски" },
  { tag: "ms", name: "Malay", ownName: "Bahasa Melayu" },
  { tag: "ml", name: "Malayalam", ownName: "മലയാളം" },
  { tag: "mt", name: "Maltese", ownName: "Malti" },
  { tag: "mr", name: "Marathi", ownName: "मराठी" },
  { tag: "mn", name: "Mongolian", ownName: "Монгол" },
  { tag: "ne", name: "Nepali", ownName: "नेपाली" },
  { tag: "no", name: "Norwegian", ownName: "Norsk" },
  { tag: "ps", name: "Pashto", ownName: "پښتو" },
  { tag: "fa", name: "Persian", ownName: "فارسی" },
  { tag: "pl", name: "Polish", ownName: "Polski" },
  { tag: "pt", name: "Portuguese", ownName: "Português" },
  { tag: "pa", name: "Punjabi", ownName: "ਪੰਜਾਬੀ" },
  { tag: "ro", name: "Romanian", ownName: "Română" },
  { tag: "ru", name: "Russian", ownName: "Русский" },
  { tag: "sr", name: "Serbian", ownName: "Српски" },
  { tag: "si", name: "Sinhala", ownName: "සිංහල" },
  { tag: "sk", name: "Slovak", ownName: "Slovenčina" },
  { tag: "sl", name: "Slovenian", ownName: "Slovenščina" },
  { tag: "so", name: "Somali", ownName: "Soomaali" },
  { tag: "es", name: "Spanish", ownName: "Español" },
  { tag: "sw", name: "Swahili", ownName: "Kiswahili" },
  { tag: "sv", name: "Swedish", ownName: "Svenska" },
  { tag: "tg", name: "Tajik", ownName: "Тоҷикӣ" },
  { tag: "ta", name: "Tamil", ownName: "தமிழ்" },
  { tag: "te", name: "Telugu", ownName: "తెలుగు" },
  { tag: "th", name: "Thai", ownName: "ไทย" },
  { tag: "ti", name: "Tigrinya", ownName: "ትግርኛ" },
  { tag: "tr", name: "Turkish", ownName: "Türkçe" },
  { tag: "tk", name: "Turkmen", ownName: "Türkmençe" },
  { tag: "uk", name: "Ukrainian", ownName: "Українська" },
  { tag: "ur", name: "Urdu", ownName: "اردو" },
  { tag: "uz", name: "Uzbek", ownName: "Oʻzbekcha" },
  { tag: "vi", name: "Vietnamese", ownName: "Tiếng Việt" },
  { tag: "cy", name: "Welsh", ownName: "Cymraeg" },
  { tag: "yo", name: "Yoruba", ownName: "Yorùbá" },
  { tag: "zu", name: "Zulu", ownName: "isiZulu" },
];

/** Other tags that sites use for some of these. */
const otherTags: Partial<Record<string, string>> = { nb: "no", nn: "no", iw: "he", in: "id", tl: "fil" };

/** The language of a tag such as "pt-BR"; undefined when it isn't in the list. */
export function languageOf(tag: string | null): Language | undefined {
  const [first = ""] = (tag ?? "").toLowerCase().split("-");
  const known = otherTags[first] ?? first;
  return languages.find((language) => language.tag === known);
}

const marks = new RegExp(String.raw`\p{M}`, "gu");

/** Lets "turk" and "türkçe" both find Turkish, whether or not the reader types the marks on letters. */
function bare(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(marks, "").trim();
}

export function languagesNamed(typed: string): readonly Language[] {
  const wanted = bare(typed);
  return languages.filter(({ name, ownName }) => bare(name).includes(wanted) || bare(ownName).includes(wanted));
}
