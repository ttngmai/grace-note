import {
  Bible,
  Commentary,
  Hymn,
  HymnNumberAndTitle,
  Lexicon,
  Theme,
  ThemeIdAndWord
} from './models.js'

export type PagedResult<T> = {
  data: T[]
  totalCount: number
  currentPage: number
  totalPages: number
}

export enum PanelCategory {
  BIBLE = '성경',
  COMMENTARY = '해석',
  CODED_BIBLE = '원어코드',
  LEXICON = '원어',
  NONE = '없음'
}

export type PanelState = 'normal' | 'master' | 'hidden'

export type PanelLayout = {
  id: string
  row: number
  col: number
  state: PanelState
  originalState?: PanelState // 숨기기 전에 상태를 기억
  mergeRange?: { startRow: number; startCol: number; endRow: number; endCol: number }
}

export type PanelColorSet = {
  backgroundColor?: string
  textColor?: string
  accent1Color?: string
  accent2Color?: string
}

export type PanelSettings = {
  id: string
  isBase: boolean
  category: PanelCategory
  version: string
  backgroundColor: string
  textColor: string
  accent1Color?: string
  accent2Color?: string
  dictionaryDefinitionColors?: PanelColorSet
  dictionaryOccurrenceColors?: PanelColorSet
}

export type PanelGrid = {
  panels: PanelLayout[]
  settings: Record<string, PanelSettings>
}

export type ColumnSelectorState = {
  visible: boolean
  selectedIndices: number[]
}

export type ViewerSettings = {
  backgroundColor: string
  textColor: string
}

export type FindBible = (version: string, book: number, chapter: number) => Promise<Bible[]>

export type FindCommentary = (
  version: string,
  book: number,
  chapter: number
) => Promise<Commentary[]>

export type FindKeywordFromBibleParams = {
  version: string
  bookRange: [number, number]
  keywords: string[]
  matchType: 'all' | 'any'
}

export type FindKeywordFromBible = (
  params: FindKeywordFromBibleParams & {
    page?: number
    pageSize?: number
  }
) => Promise<PagedResult<Bible>>

export type FindLexicalCodeFromBibleParams = {
  version: string
  bookRange: [number, number]
  codes: string[]
  matchType: 'all' | 'any'
}

export type FindLexicalCodeFromBible = (
  params: FindLexicalCodeFromBibleParams & {
    page?: number
    pageSize?: number
  }
) => Promise<PagedResult<Bible>>

export type BibleDictionaryTestament = 'old' | 'new'

export type BibleDictionaryTopic = {
  id: number
  title: string
  code: string | null
}

export type BibleDictionaryBook = { id: number; name: string }

export type BibleDictionaryOccurrence = {
  position: number
  reference: string
  book: number
  chapter: number
  verse: number
  markedText: string
}

export type BibleDictionaryReference = {
  position: number
  reference: string
  startOffset: number
  endOffset: number
}

export type BibleDictionaryVerse = {
  reference: string
  book: number
  chapter: number
  verse: number
  text: string
}

export type BibleDictionaryEntry = BibleDictionaryTopic & {
  pronunciation: string
  definition: string
  references: BibleDictionaryReference[]
  occurrences: BibleDictionaryOccurrence[]
}

export type ListBibleDictionaryTopics = (
  testament: BibleDictionaryTestament,
  bookId?: number
) => Promise<BibleDictionaryTopic[]>
export type ListBibleDictionaryBooks = (
  testament: BibleDictionaryTestament
) => Promise<BibleDictionaryBook[]>
export type FindBibleDictionaryEntry = (topicId: number) => Promise<BibleDictionaryEntry | null>
export type FindBibleDictionaryReference = (
  topicId: number,
  position: number
) => Promise<{ partial: boolean; verses: BibleDictionaryVerse[] } | null>

export type FindLexicon = (version: string, code: string) => Promise<Lexicon[]>

export type FindHymn = (hymnNumber: string) => Promise<Hymn[]>

export type FindKeywordFromHymnParams = {
  searchTarget: 'title' | 'lyrics' | 'both'
  keywords: string[]
  matchType: 'all' | 'any'
}

export type FindKeywordFromHymn = (
  params: FindKeywordFromHymnParams & {
    page?: number
    pageSize?: number
  }
) => Promise<PagedResult<Hymn>>

export type FindHymnNumberAndTitle = () => Promise<HymnNumberAndTitle[]>

export type HymnPageViewMode = 'score' | 'search' | 'list'

export type ScoreViewMode = 'imageMode' | 'textMode'

export type FindThemeById = (id: number) => Promise<Theme | null>

export type FindThemeIdAndWord = () => Promise<ThemeIdAndWord[]>

export type ThemeTopic = {
  id: number
  testament: 'old' | 'new'
  title: string
  code: string | null
  pronunciation: string
  original: string
}
export type ThemeWord = {
  code: string
  original: string
  pronunciation: string
  definition: string
}
export type ThemeVerse = { reference: string; text: string; highlights: number[] }
export type ThemeDictionaryAPI = {
  list: (section: 'old' | 'new') => Promise<ThemeTopic[]>
  words: (id: number) => Promise<ThemeWord[]>
  verses: (section: 'old' | 'new', code: string) => Promise<ThemeVerse[]>
  reference: (label: string) => Promise<ThemeVerse[]>
}
export type StrongEntry = { code: string; word: string; pronunciation: string; definition: string }
export type FindStrongData = (
  code: string,
  mode: 'passages' | 'synonyms'
) => Promise<{ content: string; entries: StrongEntry[] }>
