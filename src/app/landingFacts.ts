/**
 * landingFacts.ts
 * The only figures on the landing page, each with the source it comes from (board-ui R5.5).
 * A figure with no `sourceUrl` is not shown. Do not add a figure here without a source that has
 * been read and checked. The wording is the product owner's and is shown as written.
 */
export interface LandingFact {
  id: string
  /** The sentence shown on the card. */
  text: string
  /** The name of the source, shown in the link: "Source: <sourceLabel>". */
  sourceLabel: string
  sourceUrl: string
}
export const LANDING_FACTS: readonly LandingFact[] = [
  {
    id: 'eye-gaze-speed',
    text: 'Eye-gaze typing is usually under 10 words a minute.',
    sourceLabel: 'Cai et al., Nature Communications, 2024',
    sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11530652',
  },
  {
    id: 'phrase-prediction',
    text: 'AI phrase predictions made typing 29 to 60% faster for two people with ALS.',
    sourceLabel: 'Cai et al., Nature Communications, 2024',
    sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11530652',
  },
  {
    id: 'netravaad-cost',
    text: 'Netravaad, an eye-gaze device made in India, costs Rs 1,65,000. Planchette is free and needs only a webcam.',
    sourceLabel: 'Amrita Vishwa Vidyapeetham',
    sourceUrl: 'https://www.amrita.edu/news/amrita-vishwa-vidyapeetham-groundbreaking-technology-gives-the-ability-to-communicate-through-eye-gestures/',
  },
]
/** The facts that may be shown: only those with a source link. */
export function shownFacts(facts: readonly LandingFact[]): LandingFact[] {
  return facts.filter((f) => f.sourceUrl.trim().length > 0 && f.sourceLabel.trim().length > 0 && f.text.trim().length > 0)
}
