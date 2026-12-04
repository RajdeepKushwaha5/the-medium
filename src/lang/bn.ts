/**
 * bn.ts
 * The Bengali language pack (language-packs spec, added through the "Add a language pack" hook).
 *
 * Every phrase, need label and the emergency text below is machine drafted, needs a native
 * speaker. Bengali is not derived from suggest/phrases.ts the way en.ts and hi.ts are, because
 * `phraseText()` only supports 'en' and 'hi' (see suggest/phrases.ts): this pack's `phrases` map
 * is written out directly, translated by hand from suggest/phrases.ts's English Phrase.en field
 * for each id.
 *
 * Font: no Bengali font is installed in this project today. `@fontsource/noto-sans-bengali` is
 * not a dependency, so `fontNote` says so plainly rather than naming a font that is not actually
 * loaded. A caregiver using this pack before a Bengali font is added will see the browser's
 * fallback font for Bengali script, not a broken character.
 */
import type { LanguagePack } from './types.ts'

/** machine drafted, needs a native speaker */
const PHRASES_BN: LanguagePack['phrases'] = {
  'yes-please': 'হ্যাঁ, দয়া করে।',
  yes: 'হ্যাঁ।',
  'yes-thanks': 'হ্যাঁ, ধন্যবাদ।',
  'no-thanks': 'না, ধন্যবাদ।',
  no: 'না।',
  'not-now': 'এখন না, পরে।',
  'a-little': 'একটু মাত্র।',
  'not-sure': 'নিশ্চিত নই, ভাবতে দিন।',
  'ask-later': 'পরে আবার জিজ্ঞাসা করো।',
  'feel-good': 'আজ আমি ভালো আছি।',
  'feel-tired': 'আমি ক্লান্ত, একটু বিশ্রাম লাগবে।',
  'feel-ok': 'আমি ঠিক আছি, খারাপ না।',
  'feel-low': 'মনটা একটু খারাপ।',
  pain: 'আমার ব্যথা হচ্ছে।',
  'pain-where': 'ব্যথা হচ্ছে, আমার অবস্থান দেখো।',
  water: 'একটু পানি দাও, দয়া করে।',
  tea: 'এক কাপ চা হলে ভালো হতো।',
  hungry: 'আমার খিদে পেয়েছে।',
  'not-hungry': 'এখন খিদে নেই।',
  toilet: 'আমার টয়লেটে যাওয়া দরকার।',
  'move-me': 'দয়া করে আমার অবস্থান বদলাতে সাহায্য করো।',
  'too-hot': 'আমার খুব গরম লাগছে।',
  'too-cold': 'আমার ঠান্ডা লাগছে।',
  'window-open': 'হ্যাঁ, এখানে বদ্ধ লাগছে।',
  'window-closed': 'না, বন্ধ থাকুক, আমার ঠান্ডা লাগছে।',
  medicine: 'আমার ওষুধের সময় হয়েছে কি?',
  sleep: 'আমি এখন ঘুমাতে চাই।',
  lights: 'দয়া করে আলো কমিয়ে দাও।',
  tv: 'টিভি চালিয়ে দাও।',
  music: 'একটু গান চালাতে পারো?',
  wait: 'অনুগ্রহ করে অপেক্ষা করো, আমি উত্তর দিচ্ছি।',
  repeat: 'আবার বলতে পারো?',
  slower: 'দয়া করে একটু ধীরে বলো।',
  'call-family': 'আমার পরিবারকে ফোন করতে পারো?',
  doctor: 'আমি ডাক্তার দেখাতে চাই।',
  'thank-you': 'অনেক ধন্যবাদ।',
  'love-you': 'আমি তোমাকে ভালোবাসি।',
  'good-morning': 'সুপ্রভাত! আমার ঘুম ভালো হয়েছে।',
  hello: 'নমস্কার! তোমাকে দেখে ভালো লাগলো।',
  stay: 'দয়া করে আরেকটু থাকো।',
  bye: 'বিদায়, আবার তাড়াতাড়ি এসো।',
  funny: 'হা! এটা মজার।',
  'tell-more': 'এটা নিয়ে আরও বলো।',
}

/** machine drafted, needs a native speaker */
const NEED_LABELS_BN: LanguagePack['needLabels'] = {
  pain: 'ব্যথা',
  water: 'পানি',
  toilet: 'টয়লেট',
  'move-me': 'অবস্থান',
  'too-hot': 'গরম',
  'too-cold': 'ঠান্ডা',
  yes: 'হ্যাঁ',
  no: 'না',
  wait: 'অপেক্ষা',
}

/** machine drafted, needs a native speaker */
const EMERGENCY_SENTENCE_BN = 'সাহায্য করো, দয়া করে। আমার এখনই কাউকে প্রয়োজন।'
/** machine drafted, needs a native speaker */
const EMERGENCY_TITLE_BN = 'সাহায্য প্রয়োজন'
/** machine drafted, needs a native speaker */
const EMERGENCY_INSTRUCTION_BN = 'দ্য মিডিয়াম ব্যবহারকারী সাহায্য চেয়েছেন। দয়া করে এখনই তাদের কাছে যান।'

/** machine drafted, needs a native speaker: everyday words matching suggest/predict.ts's English
 * common word list in meaning, not a transliteration. */
const COMMON_WORDS_BN = [
  'আমি', 'তুমি', 'আপনি', 'এই', 'সেই', 'এবং', 'হয়', 'দয়া করে', 'চাই', 'দরকার', 'আমার', 'না',
  'হ্যাঁ', 'না', 'করতে পারো', 'সাহায্য', 'পানি', 'ধন্যবাদ', 'ভালোবাসা', 'ভালো', 'অনুভব',
  'ব্যথা', 'ক্লান্ত', 'ঘুম', 'খাওয়া', 'পান', 'গরম', 'ঠান্ডা', 'আরও', 'কম', 'এখন', 'পরে', 'আজ',
  'আগামীকাল', 'এখানে', 'সেখানে', 'কী', 'কখন', 'কোথায়', 'কে', 'কেন', 'কীভাবে', 'এটা', 'সঙ্গে',
  'জন্য', 'ভিতরে', 'উপরে', 'নিচে', 'বাইরে', 'যাও', 'আসো', 'ফোন', 'বলো', 'দেখো', 'ঘোরাও',
  'অবস্থান', 'বিছানা', 'চেয়ার', 'জানালা', 'দরজা', 'আলো', 'গান', 'টিভি', 'ডাক্তার', 'নার্স',
  'ওষুধ', 'টয়লেট', 'কম্বল', 'বালিশ', 'খাবার', 'চা', 'কফি', 'জুস', 'দুধ', 'খিদে', 'তৃষ্ণা',
  'খুশি', 'দুঃখ', 'ভয়', 'রাগ', 'বিরক্ত', 'ঠিক', 'ভালো', 'খারাপ', 'আবার', 'থামো', 'অপেক্ষা',
  'ধীরে', 'তাড়াতাড়ি', 'বাড়ি', 'পরিবার', 'মা', 'বাবা', 'ছেলে', 'মেয়ে', 'স্ত্রী', 'স্বামী',
  'বন্ধু', 'ভাই', 'বোন', 'সকাল', 'রাত', 'সময়', 'দুঃখিত', 'নমস্কার', 'বিদায়',
] as const

export const bn: LanguagePack = {
  code: 'bn',
  displayName: 'বাংলা',
  direction: 'ltr',
  recognitionTag: 'bn-IN',
  synthesisTags: ['bn-IN', 'bn-BD', 'bn'],
  phrases: PHRASES_BN,
  needLabels: NEED_LABELS_BN,
  emergencySentence: EMERGENCY_SENTENCE_BN,
  emergencyTitle: EMERGENCY_TITLE_BN,
  emergencyInstruction: EMERGENCY_INSTRUCTION_BN,
  commonWords: COMMON_WORDS_BN,
  fontNote: null, // no Bengali font is installed in this project; see the file header note.
}
