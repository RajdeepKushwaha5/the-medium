/**
 * script.ts
 * The 60 second tour's fixed script (board-ui style, judge facing). Pure data: three exchanges,
 * each a partner question and four recorded replies. These are shown on screen and in code as
 * "Recorded replies for the tour", so nothing here pretends to be live suggestion or a real voice
 * recognising anything. The tour never calls the suggestion pipeline or the network.
 */

export interface TourExchange {
  id: string
  /** The partner's question, shown in the "They said" strip and spoken aloud. */
  question: string
  /** Four recorded replies, shown exactly like real suggestions but labelled as recorded. */
  replies: readonly string[]
}

/** Shown on screen wherever recorded replies appear, so nothing is mistaken for a live answer. */
export const RECORDED_LABEL = 'Recorded replies for the tour'

export const TOUR_SCRIPT: readonly TourExchange[] = [
  {
    id: 'tea-or-window',
    question: 'Would you like some tea, or shall I open the window?',
    replies: ['Tea would be lovely, thank you.', 'Open the window, please.', 'Neither right now, thank you.', "I'm not sure. Let me think."],
  },
  {
    id: 'slept-well',
    question: 'How did you sleep last night?',
    replies: ["I slept well, thank you.", "I'm tired. I need some rest.", 'Not great, I was uncomfortable.', 'I am okay. Not bad.'],
  },
  {
    id: 'daughter-calling',
    question: 'Your daughter is calling at six. What should I tell her?',
    replies: ['Tell her I love her and I will talk soon.', 'Ask her to call a little later.', 'Put her on speaker, please.', 'Tell her everything is fine.'],
  },
] as const
