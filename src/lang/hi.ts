/**
 * hi.ts
 * The Hindi language pack (language-packs spec, task 3). Most fields are built from the existing
 * Hindi data already in the app, the same way en.ts is. Two fields are new because the pre-spec
 * code never had them: `commonWords` (word prediction had no Hindi list before this spec, so there
 * is nothing to preserve, R2.2) and `emergencyTitle` / `emergencyInstruction` (the pre-spec
 * EmergencyOverlay showed English for both even when the alert's language was Hindi, the defect
 * review-three-chairs flagged as E-01). Both are marked for native speaker review below, the same
 * as any new pack a caregiver adds with the Add a language pack hook.
 */
import { PHRASES, phraseText } from '@/suggest/phrases.ts'
import type { LanguagePack } from './types.ts'

/** Machine drafted from everyday Hindi words that match suggest/predict.ts's English list in
 * meaning, not a transliteration. Needs a native speaker to check wording and completeness. */
const COMMON_WORDS_HI = [
  'मैं', 'तुम', 'आप', 'यह', 'वह', 'और', 'है', 'कृपया', 'चाहिए', 'मुझे', 'नहीं',
  'हाँ', 'नहीं', 'कर', 'सकते', 'मदद', 'पानी', 'धन्यवाद', 'शुक्रिया', 'प्यार', 'अच्छा', 'महसूस',
  'दर्द', 'थका', 'सोना', 'खाना', 'पीना', 'गर्म', 'ठंडा', 'और', 'कम', 'अभी', 'बाद',
  'आज', 'कल', 'यहाँ', 'वहाँ', 'क्या', 'कब', 'कहाँ', 'कौन', 'क्यों', 'कैसे', 'वह', 'यह', 'साथ',
  'के लिए', 'में', 'पर', 'ऊपर', 'नीचे', 'बाहर', 'जाओ', 'आओ', 'फ़ोन', 'बताओ', 'देखो',
  'देखो', 'घुमाओ', 'करवट', 'बिस्तर', 'कुर्सी', 'खिड़की', 'दरवाज़ा', 'लाइट', 'गाना', 'टीवी', 'फ़ोन',
  'डॉक्टर', 'नर्स', 'दवाई', 'बाथरूम', 'वाशरूम', 'कंबल', 'तकिया', 'खाना', 'चाय', 'कॉफ़ी',
  'जूस', 'दूध', 'भूख', 'प्यास', 'खुश', 'उदास', 'डरा', 'गुस्सा', 'बोर', 'ठीक', 'ठीक',
  'बेहतर', 'बुरा', 'फिर', 'रुको', 'रुको', 'धीरे', 'तेज़', 'घर', 'परिवार', 'माँ', 'पिता',
  'बेटा', 'बेटी', 'पत्नी', 'पति', 'दोस्त', 'भाई', 'बहन', 'सुबह', 'रात', 'समय',
  'कृपया', 'माफ़ी', 'नमस्ते', 'अलविदा', 'मुँह', 'सिर', 'पीठ', 'पैर', 'हाथ', 'हाथ', 'पैर',
  'खुजली', 'खुजली', 'असहज', 'पोज़िशन', 'खबर', 'क्रिकेट', 'मैच', 'किताब', 'पढ़ो', 'खोलो',
  'बंद', 'बंद', 'वाशरूम', 'पंखा', 'एसी', 'हवा', 'बाहर', 'चलना', 'व्हीलचेयर', 'चश्मा',
] as const

/** Machine drafted. Needs a native speaker to check wording before it is relied on in an alert. */
const EMERGENCY_TITLE_HI = 'मदद चाहिए'
const EMERGENCY_INSTRUCTION_HI = 'द मीडियम के उपयोगकर्ता ने मदद माँगी है। कृपया अभी उनके पास जाएँ।'

/** Built from the current NEED_LABELS.hi in board/Needs.tsx, until task 6 moves it here. */
const NEED_LABELS_HI: LanguagePack['needLabels'] = {
  pain: 'दर्द',
  water: 'पानी',
  toilet: 'बाथरूम',
  'move-me': 'करवट',
  'too-hot': 'गर्मी',
  'too-cold': 'ठंड',
  yes: 'हाँ',
  no: 'नहीं',
  wait: 'रुको',
}

const phrasesHi: LanguagePack['phrases'] = Object.fromEntries(
  PHRASES.map((p) => [p.id, phraseText(p, 'hi')]),
) as LanguagePack['phrases']

export const hi: LanguagePack = {
  code: 'hi',
  displayName: 'हिन्दी',
  direction: 'ltr',
  recognitionTag: 'hi-IN',
  synthesisTags: ['hi-IN', 'hi'],
  phrases: phrasesHi,
  needLabels: NEED_LABELS_HI,
  emergencySentence: 'मदद कीजिए। मुझे अभी किसी की ज़रूरत है।',
  emergencyTitle: EMERGENCY_TITLE_HI,
  emergencyInstruction: EMERGENCY_INSTRUCTION_HI,
  commonWords: COMMON_WORDS_HI,
  fontNote: 'Noto Sans Devanagari',
}
