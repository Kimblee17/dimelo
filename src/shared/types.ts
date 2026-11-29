export type ExerciseType = 'word' | 'cloze' | 'conjugation' | 'sentence' | 'situation' | 'burst'

export type Outcome =
  | 'exact'
  | 'accent'
  | 'typo'
  | 'article'
  | 'wrong'
  | 'skipped'
  | 'self-good'
  | 'self-hard'

/** 1 = Again, 2 = Hard, 3 = Good, 4 = Easy (valeurs de ts-fsrs). */
export type RatingValue = 1 | 2 | 3 | 4

export type HintLevel = 0 | 1 | 2

export type InputMode = 'keyboard' | 'voice'
