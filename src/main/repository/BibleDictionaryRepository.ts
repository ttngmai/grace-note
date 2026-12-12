import BetterSqlite3 from 'better-sqlite3'
import path from 'node:path'
import type {
  BibleDictionaryOccurrence,
  BibleDictionarySynonym,
  BibleDictionaryTopic,
  FindBibleDictionaryEntry,
  ListBibleDictionaryTopics
} from '@shared/types.js'

type TopicRow = BibleDictionaryTopic & {
  testament: string
  topicSynonyms: string
  pronunciation: string | null
  definition: string | null
  entrySynonyms: string | null
}

function openBibleDictionary(): BetterSqlite3.Database {
  const root = process.env.NODE_ENV === 'development' ? 'src' : process.resourcesPath
  const filename = path.join(root, 'database', 'dictionary', '단어설명.db')
  return new BetterSqlite3(filename, { readonly: true, fileMustExist: true })
}

export const listBibleDictionaryTopics: ListBibleDictionaryTopics = async (testament) => {
  const db = openBibleDictionary()
  try {
    return db
      .prepare('SELECT id, title, code FROM topic WHERE testament = ? ORDER BY title, id')
      .all(testament) as BibleDictionaryTopic[]
  } finally {
    db.close()
  }
}

export const findBibleDictionaryEntry: FindBibleDictionaryEntry = async (topicId) => {
  const db = openBibleDictionary()
  try {
    const topic = db
      .prepare(
        'SELECT t.id, t.title, t.code, t.testament, t.synonym_codes AS topicSynonyms, ' +
          'e.pronunciation, e.definition, e.synonym_codes AS entrySynonyms ' +
          'FROM topic t LEFT JOIN entry e ON e.testament = t.testament AND e.code = t.code ' +
          'WHERE t.id = ?'
      )
      .get(topicId) as TopicRow | undefined
    if (!topic) return null

    const lookupSynonym = db.prepare(
      'SELECT code, title FROM entry WHERE testament = ? AND code = ?'
    )
    const synonymCodes = new Set<string>([
      ...JSON.parse(topic.topicSynonyms),
      ...JSON.parse(topic.entrySynonyms ?? '[]')
    ])
    const synonyms = Array.from(synonymCodes)
      .map((code) => lookupSynonym.get(topic.testament, code) as BibleDictionarySynonym | undefined)
      .filter((synonym): synonym is BibleDictionarySynonym => synonym !== undefined)
    const rows = db
      .prepare(
        'SELECT o.position, v.reference, v.text, o.highlights ' +
          'FROM occurrence o JOIN verse v ON v.id = o.verse_id ' +
          'WHERE o.testament = ? AND o.code = ? ORDER BY o.position'
      )
      .all(topic.testament, topic.code) as Array<
      Omit<BibleDictionaryOccurrence, 'highlights'> & { highlights: string }
    >
    const occurrences: BibleDictionaryOccurrence[] = rows.map(({ highlights, ...row }) => ({
      ...row,
      highlights: JSON.parse(highlights)
    }))

    return {
      id: topic.id,
      title: topic.title,
      code: topic.code,
      pronunciation: topic.pronunciation ?? '',
      definition: topic.definition ?? '',
      synonyms,
      occurrences
    }
  } finally {
    db.close()
  }
}
