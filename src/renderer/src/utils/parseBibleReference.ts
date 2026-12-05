import { BIBLE_COUNT_INFO, BOOK_INFO } from '@shared/constants'

export type BibleReference = {
  book: number
  chapter: number
  verse: number
}

export type BibleQueryMatch = {
  book: number
  chapter: number | null
  verse: number | null
  hasVerse: boolean
}

const BOOK_ALIASES = BOOK_INFO.flatMap((book) => {
  const aliases = book.name === book.shortName ? [book.shortName] : [book.name, book.shortName]
  return aliases.map((alias) => ({ book: book.id, alias }))
}).sort((a, b) => b.alias.length - a.alias.length || a.book - b.book)

const LAST_VERSE = new Map<string, number>(
  BIBLE_COUNT_INFO.map((info) => [`${info.book}:${info.chapter}`, info.lastVerse])
)

function normalizeReference(input: string): string {
  return input
    .trim()
    .replace(/[０-９]/g, (digit) => String.fromCharCode(digit.charCodeAt(0) - 0xfee0))
    .replace(/[：．.;,]/g, ':')
    .replace(/\s+/g, '')
}

function resolveBook(bookText: string): number | null {
  const exact = BOOK_ALIASES.find((item) => item.alias === bookText)
  if (exact) return exact.book

  const candidates = BOOK_INFO.filter(
    (item) => item.shortName.startsWith(bookText) || item.name.startsWith(bookText)
  )
  if (candidates.length === 0) return null

  return [...candidates].sort((a, b) => a.id - b.id)[0].id
}

function parsePartialRest(
  rest: string,
  book: number
): Pick<BibleQueryMatch, 'chapter' | 'verse' | 'hasVerse'> | null {
  if (rest === '') {
    return { chapter: null, verse: null, hasVerse: false }
  }

  const matched = rest.match(/^(\d+)(?:(장|편|:)(\d+)?)?(절)?$/)
  if (!matched) return null
  if (matched[4] && !matched[3]) return null

  const chapter = Number(matched[1])
  if (!Number.isInteger(chapter) || chapter < 1) return null

  const separator = matched[2]
  const verseText = matched[3]
  const lastVerse = LAST_VERSE.get(`${book}:${chapter}`)
  if (!lastVerse) {
    return { chapter: null, verse: null, hasVerse: false }
  }

  const hasVerse = separator === ':' || verseText !== undefined
  if (!hasVerse) {
    return { chapter, verse: null, hasVerse: false }
  }
  if (!verseText) {
    return { chapter, verse: null, hasVerse: true }
  }

  const verse = Number(verseText)
  if (!Number.isInteger(verse) || verse < 1 || verse > lastVerse) {
    return { chapter, verse: null, hasVerse: true }
  }

  return { chapter, verse, hasVerse: true }
}

export function matchBibleQuery(input: string): BibleQueryMatch | null {
  const compact = normalizeReference(input)
  if (!compact) return null

  const numberIndex = compact.search(/\d/)
  const bookText = numberIndex === -1 ? compact : compact.slice(0, numberIndex)
  const rest = numberIndex === -1 ? '' : compact.slice(numberIndex)
  if (!bookText) return null

  const book = resolveBook(bookText)
  if (!book) return null

  const partial = parsePartialRest(rest, book)
  if (!partial) return null

  return { book, ...partial }
}

export function parseBibleReference(input: string): BibleReference | null {
  const matched = matchBibleQuery(input)
  if (!matched || matched.chapter === null) return null
  if (matched.hasVerse && matched.verse === null) return null

  const verse = matched.verse ?? 1
  const lastVerse = LAST_VERSE.get(`${matched.book}:${matched.chapter}`)
  if (!lastVerse || verse > lastVerse) return null

  return { book: matched.book, chapter: matched.chapter, verse }
}
