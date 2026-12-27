import Database from 'better-sqlite3'
import { app } from 'electron'
import path from 'node:path'
import type { ThemeDictionaryAPI, ThemeTopic, ThemeWord, ThemeVerse } from '@shared/types.js'

function query<T>(sql: string, ...params: (number | string)[]): T[] {
  const root = app.isPackaged ? process.resourcesPath : path.join(app.getAppPath(), 'src')
  const db = new Database(path.join(root, 'database', 'theme', '주제.db'), {
    readonly: true,
    fileMustExist: true
  })
  try {
    return db.prepare(sql).all(...params) as T[]
  } finally {
    db.close()
  }
}

export const themeDictionary: ThemeDictionaryAPI = {
  list: async (section) =>
    query<ThemeTopic>(
      `SELECT t.id,t.testament,t.title,t.code,coalesce(e.pronunciation,'') pronunciation,coalesce(e.original,'') original
 FROM topic t LEFT JOIN entry e USING(testament,code) WHERE t.testament=? ORDER BY t.title,t.id`,
      section
    ),
  words: async (id) =>
    query<ThemeWord>(
      `WITH codes AS (
 SELECT testament,code,-1 pos FROM topic WHERE id=?
 UNION ALL SELECT testament,j.value,j.key FROM topic,json_each(topic.synonym_codes) j WHERE topic.id=?)
 SELECT e.code,e.original,e.pronunciation,e.definition FROM codes JOIN entry e USING(testament,code) ORDER BY pos`,
      id,
      id
    ),
  verses: async (section, code) =>
    query<Omit<ThemeVerse, 'highlights'> & { highlights: string }>(
      `SELECT reference,text,highlights FROM occurrence JOIN verse ON verse.id=verse_id
 WHERE testament=? AND code=? ORDER BY position`,
      section,
      code
    ).map((v) => ({ ...v, highlights: JSON.parse(v.highlights) })),
  reference: async (label) => {
    const [first, last] = label.split('-')
    const start = Number(first.split(':')[1])
    const end = Number(last || start)
    if (!Number.isInteger(end) || end < start || end - start > 175) return []
    const refs = Array.from({ length: end - start + 1 }, (_, i) =>
      first.replace(/\d+$/, String(start + i))
    )
    return query<{ reference: string; text: string }>(
      'SELECT reference,text FROM verse WHERE reference IN (' + refs.map(() => '?').join(',') + ')',
      ...refs
    )
      .sort((a, b) => refs.indexOf(a.reference) - refs.indexOf(b.reference))
      .map((v) => ({ ...v, highlights: [] }))
  }
}
