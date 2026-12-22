import BetterSqlite3 from 'better-sqlite3'
import { app } from 'electron'
import path from 'node:path'
import { normalizeLexicalCode } from '@shared/lexicalCode.js'
import type {
  FindStrongData,
  StrongEntry,
  BibleDictionaryBook,
  BibleDictionaryEntry,
  BibleDictionaryOccurrence,
  BibleDictionaryReference,
  BibleDictionaryTopic,
  BibleDictionaryVerse,
  FindBibleDictionaryEntry,
  FindBibleDictionaryReference,
  ListBibleDictionaryBooks,
  ListBibleDictionaryTopics
} from '@shared/types.js'

function openBibleDictionary(): BetterSqlite3.Database {
  const root = app.isPackaged ? process.resourcesPath : path.join(app.getAppPath(), 'src')
  const filename = path.join(root, 'database', 'dictionary', '단어설명.db')
  return new BetterSqlite3(filename, { readonly: true, fileMustExist: true })
}

export const listBibleDictionaryTopics: ListBibleDictionaryTopics = async (testament, bookId) => {
  const db = openBibleDictionary()
  try {
    const section = testament === 'old' ? 'OT' : 'NT'
    if (bookId === undefined) {
      return db
        .prepare(
          `
        SELECT id, title, word_code AS code FROM topics
        WHERE testament = ? ORDER BY list_order
      `
        )
        .all(section) as BibleDictionaryTopic[]
    }
    return db
      .prepare(
        `
      SELECT t.id, t.title, t.word_code AS code
      FROM topic_books b JOIN topics t ON t.id = b.topic_id
      WHERE b.book_id = ? AND t.testament = ? ORDER BY t.list_order
    `
      )
      .all(bookId, section) as BibleDictionaryTopic[]
  } finally {
    db.close()
  }
}

export const listBibleDictionaryBooks: ListBibleDictionaryBooks = async (testament) => {
  const db = openBibleDictionary()
  try {
    return db
      .prepare('SELECT id, name FROM books WHERE testament = ? ORDER BY id')
      .all(testament === 'old' ? 'OT' : 'NT') as BibleDictionaryBook[]
  } finally {
    db.close()
  }
}

export const findBibleDictionaryEntry: FindBibleDictionaryEntry = async (topicId) => {
  const db = openBibleDictionary()
  try {
    const topic = db
      .prepare(
        `
      SELECT id, title, word_code AS code, coalesce(pronunciation, '') AS pronunciation,
             commentary AS definition
      FROM topics WHERE id = ?
    `
      )
      .get(topicId) as Omit<BibleDictionaryEntry, 'references' | 'occurrences'> | undefined
    if (!topic) return null

    const references = db
      .prepare(
        `
      SELECT position, label AS reference, start_offset AS startOffset, end_offset AS endOffset
      FROM topic_references
      WHERE topic_id = ? AND start_offset IS NOT NULL AND start_verse_id IS NOT NULL
      ORDER BY start_offset, position
    `
      )
      .all(topicId) as BibleDictionaryReference[]
    const occurrences = db
      .prepare(
        `
      SELECT position, label AS reference, book_id AS book, chapter, verse, marked_text AS markedText
      FROM topic_occurrences WHERE topic_id = ? ORDER BY position
    `
      )
      .all(topicId) as BibleDictionaryOccurrence[]

    return { ...topic, references, occurrences }
  } finally {
    db.close()
  }
}

export const findBibleDictionaryReference: FindBibleDictionaryReference = async (
  topicId,
  position
) => {
  const db = openBibleDictionary()
  try {
    const rows = db
      .prepare(
        `
      SELECT r.status, v.label AS reference, v.book_id AS book, v.chapter, v.verse, v.text
      FROM topic_references r
      JOIN verses first ON first.id = r.start_verse_id
      JOIN verses last ON last.id = r.end_verse_id
      JOIN verses v ON v.book_id = first.book_id
        AND (v.chapter, v.verse) >= (first.chapter, first.verse)
        AND (v.chapter, v.verse) <= (last.chapter, last.verse)
      WHERE r.topic_id = ? AND r.position = ?
      ORDER BY v.chapter, v.verse
    `
      )
      .all(topicId, position) as Array<BibleDictionaryVerse & { status: string }>
    if (!rows.length) return null
    return {
      partial: rows[0].status === 'partial',
      verses: rows.map(({ reference, book, chapter, verse, text }) => ({
        reference,
        book,
        chapter,
        verse,
        text
      }))
    }
  } finally {
    db.close()
  }
}

export const findStrongData: FindStrongData = async (raw, mode) => {
  const code = normalizeLexicalCode(raw).replace(/^([HG])0+(?=\d)/, '$1')
  const root = app.isPackaged ? process.resourcesPath : path.join(app.getAppPath(), 'src')
  const db = new BetterSqlite3(path.join(root, 'database', 'dictionary', '성구사전.db'), {
    readonly: true,
    fileMustExist: true
  })
  try {
    if (mode === 'passages') {
      const row = db.prepare('SELECT content FROM passages WHERE code=?').get(code) as
        | { content: string }
        | undefined
      return { content: row?.content ?? '', entries: [] }
    }
    const row = db.prepare('SELECT synonyms FROM entries WHERE code=?').get(code) as
      | { synonyms: string }
      | undefined
    const codes = [
      ...new Set(
        (row?.synonyms || '')
          .split(',')
          .filter(Boolean)
          .map((number) => code[0] + number)
      )
    ]
    if (!codes.length) return { entries: [], content: '' }
    const entries = db
      .prepare(
        'SELECT code,word,pronunciation,definition FROM entries WHERE code IN (' +
          codes.map(() => '?').join(',') +
          ') ORDER BY CAST(substr(code,2) AS INTEGER),code'
      )
      .all(...codes) as StrongEntry[]
    return { entries, content: '' }
  } finally {
    db.close()
  }
}
