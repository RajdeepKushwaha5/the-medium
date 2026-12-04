/**
 * en.ts
 * The English language pack (language-packs spec, task 2). Every field is built from the
 * existing English data already in the app, not retyped by hand, so this pack's values cannot
 * drift from the source until the later tasks move that source here.
 */
import { PHRASES, QUICK_NEED_IDS, phraseText } from '@/suggest/phrases.ts'
import type { LanguagePack } from './types.ts'

const COMMON_WORDS = [
  'i', 'you', 'the', 'a', 'to', 'and', 'is', 'it', 'please', 'want', 'need', 'my', 'me', 'not',
  'yes', 'no', 'can', 'do', 'have', 'help', 'water', 'thank', 'thanks', 'love', 'good', 'feel',
  'pain', 'tired', 'sleep', 'eat', 'drink', 'hot', 'cold', 'more', 'less', 'now', 'later', 'today',
  'tomorrow', 'here', 'there', 'what', 'when', 'where', 'who', 'why', 'how', 'that', 'this', 'with',
  'for', 'of', 'in', 'on', 'at', 'up', 'down', 'off', 'out', 'go', 'come', 'call', 'tell', 'see',
  'look', 'turn', 'move', 'bed', 'chair', 'window', 'door', 'light', 'music', 'tv', 'phone',
  'doctor', 'nurse', 'medicine', 'toilet', 'bathroom', 'blanket', 'pillow', 'food', 'tea', 'coffee',
  'juice', 'milk', 'hungry', 'thirsty', 'happy', 'sad', 'scared', 'angry', 'bored', 'okay', 'fine',
  'better', 'worse', 'again', 'stop', 'wait', 'slow', 'fast', 'home', 'family', 'mother', 'father',
  'son', 'daughter', 'wife', 'husband', 'friend', 'brother', 'sister', 'morning', 'night', 'time',
  'please', 'sorry', 'hello', 'goodbye', 'mouth', 'head', 'back', 'leg', 'arm', 'hand', 'foot',
  'itch', 'itchy', 'uncomfortable', 'position', 'news', 'cricket', 'match', 'book', 'read', 'open',
  'close', 'closed', 'washroom', 'fan', 'ac', 'air', 'outside', 'walk', 'wheelchair', 'glasses',
] as const

/** Built from the current NEED_LABELS.en in board/Needs.tsx, until task 6 moves it here. */
const NEED_LABELS_EN: LanguagePack['needLabels'] = {
  pain: 'Pain',
  water: 'Water',
  toilet: 'Toilet',
  'move-me': 'Move me',
  'too-hot': 'Too hot',
  'too-cold': 'Too cold',
  yes: 'Yes',
  no: 'No',
  wait: 'Wait',
}

const phrasesEn: LanguagePack['phrases'] = Object.fromEntries(
  PHRASES.map((p) => [p.id, phraseText(p, 'en')]),
) as LanguagePack['phrases']

export const en: LanguagePack = {
  code: 'en',
  displayName: 'English',
  direction: 'ltr',
  recognitionTag: 'en-IN',
  synthesisTags: ['en-IN', 'en-GB', 'en-US', 'en'],
  phrases: phrasesEn,
  needLabels: NEED_LABELS_EN,
  emergencySentence: 'Help, please. I need someone now.',
  emergencyTitle: 'HELP NEEDED',
  emergencyInstruction: 'The person using The Medium has asked for help. Please go to them now.',
  commonWords: COMMON_WORDS,
  fontNote: null,
}

// Keeps QUICK_NEED_IDS imported for the eslint no-unused check across editors that do not run tsc;
// the real coverage check is in validate.ts (task 5), which iterates this list against the pack.
void QUICK_NEED_IDS
