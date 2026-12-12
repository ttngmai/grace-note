/* eslint-disable @typescript-eslint/explicit-function-return-type */
const { randomUUID } = require('node:crypto')
const { mkdirSync, renameSync, rmSync } = require('node:fs')
const { dirname, resolve } = require('node:path')
const { DatabaseSync } = require('node:sqlite')
const { pathToFileURL } = require('node:url')

const [oldDbPath, newDbPath, outputPath] = process.argv.slice(2)
if (!oldDbPath || !newDbPath) {
  console.error('Usage: node scripts/import-bible-dictionary.cjs <olddb.db> <newdb.db> [output.db]')
  process.exit(1)
}

const output = resolve(outputPath ?? resolve(__dirname, '../src/database/dictionary/단어설명.db'))
if ([oldDbPath, newDbPath].some((source) => resolve(source) === output)) {
  throw new Error('The output path must differ from the source databases.')
}

mkdirSync(dirname(output), { recursive: true })
const temporary = output + '.' + randomUUID() + '.tmp'
const db = new DatabaseSync(temporary)

function readSynonymCodes(...values) {
  return [
    ...new Set(values.flatMap((value) => (value ?? '').split(',').map((code) => code.trim())))
  ].filter(Boolean)
}

function splitHighlights(text) {
  const parts = text.split(/\[([^\]]+)\]/g)
  const highlights = []
  let plain = ''
  for (let index = 0; index < parts.length; index++) {
    const start = plain.length
    plain += parts[index]
    if (index % 2 === 1) highlights.push(start, plain.length)
  }
  return { plain, highlights }
}

function importSource(sourcePath, testament) {
  const sourceUrl = pathToFileURL(resolve(sourcePath))
  sourceUrl.searchParams.set('immutable', '1')
  const source = new DatabaseSync(sourceUrl, { readOnly: true })

  try {
    const entries = source.prepare('SELECT 코드, 주제명, 발음, 해설내용, 동의어 FROM 본문').all()
    const entryCodes = new Set(entries.map((row) => row.코드))
    const topicRows = source.prepare('SELECT 코드, 주제명, 동의어 FROM 주제명 ORDER BY rowid').all()
    const topics = new Map()
    const unresolvedSynonyms = new Set()
    const linkedCodes = (currentCode, synonyms) =>
      JSON.stringify(
        synonyms.filter((code) => {
          if (!entryCodes.has(code)) unresolvedSynonyms.add(code)
          return entryCodes.has(code) && code !== currentCode
        })
      )

    const insertEntry = db.prepare('INSERT INTO entry VALUES (?, ?, ?, ?, ?, ?)')
    for (const row of entries) {
      insertEntry.run(
        testament,
        row.코드,
        row.주제명?.trim() || row.코드,
        row.발음?.trim() ?? '',
        (row.해설내용 ?? '')
          .replaceAll('|', '\n')
          .replace(/\$(?=\d)/g, '')
          .trim(),
        linkedCodes(row.코드, readSynonymCodes(row.동의어))
      )
    }

    for (const row of topicRows) {
      const title = row.주제명.trim()
      const key = JSON.stringify([row.코드, title])
      const previous = topics.get(key)
      const synonyms = readSynonymCodes(previous?.synonyms.join(','), row.동의어)
      topics.set(key, { title, code: row.코드, synonyms })
    }
    const insertTopic = db.prepare(
      'INSERT INTO topic (testament, code, title, synonym_codes) VALUES (?, ?, ?, ?)'
    )
    for (const { code, title, synonyms } of topics.values()) {
      insertTopic.run(testament, code, title, linkedCodes(code, synonyms))
    }

    const verseIds = new Map()
    const insertVerse = db.prepare('INSERT INTO verse (reference, text) VALUES (?, ?)')
    const insertOccurrence = db.prepare('INSERT INTO occurrence VALUES (?, ?, ?, ?, ?)')
    let occurrences = 0
    let unlinkedDicCodes = 0
    for (const row of source.prepare('SELECT 코드, 성경본문 FROM dic').iterate()) {
      if (!entryCodes.has(row.코드)) {
        unlinkedDicCodes++
        continue
      }
      let position = 0
      for (const line of (row.성경본문 ?? '').split(/\r?\n/)) {
        if (!line.trim()) continue
        const match = /^#\s*([^|]+)\|(.+)$/.exec(line)
        if (!match) throw new Error('Unrecognized dic row for ' + testament + ':' + row.코드)
        const reference = match[1].trim()
        const { plain, highlights } = splitHighlights(match[2].trim())
        const verseKey = JSON.stringify([reference, plain])
        let verseId = verseIds.get(verseKey)
        if (verseId === undefined) {
          verseId = insertVerse.run(reference, plain).lastInsertRowid
          verseIds.set(verseKey, verseId)
        }
        insertOccurrence.run(testament, row.코드, ++position, verseId, JSON.stringify(highlights))
        occurrences++
      }
    }
    return {
      testament,
      topics: topics.size,
      entries: entries.length,
      occurrences,
      unlinkedDicCodes,
      unresolvedSynonymCodes: unresolvedSynonyms.size
    }
  } finally {
    source.close()
  }
}

try {
  db.exec(
    'PRAGMA foreign_keys = ON;' +
      'CREATE TABLE entry (' +
      'testament TEXT NOT NULL, code TEXT NOT NULL, title TEXT NOT NULL, pronunciation TEXT NOT NULL, ' +
      'definition TEXT NOT NULL, synonym_codes TEXT NOT NULL, PRIMARY KEY (testament, code)) WITHOUT ROWID;' +
      'CREATE TABLE topic (' +
      'id INTEGER PRIMARY KEY, testament TEXT NOT NULL, code TEXT, title TEXT NOT NULL, synonym_codes TEXT NOT NULL, ' +
      'FOREIGN KEY (testament, code) REFERENCES entry (testament, code));' +
      'CREATE INDEX topic_by_testament_title ON topic (testament, title);' +
      'CREATE TABLE verse (id INTEGER PRIMARY KEY, reference TEXT NOT NULL, text TEXT NOT NULL);' +
      'CREATE TABLE occurrence (' +
      'testament TEXT NOT NULL, code TEXT NOT NULL, position INTEGER NOT NULL, verse_id INTEGER NOT NULL, highlights TEXT NOT NULL, ' +
      'PRIMARY KEY (testament, code, position), FOREIGN KEY (testament, code) REFERENCES entry (testament, code), ' +
      'FOREIGN KEY (verse_id) REFERENCES verse (id)) WITHOUT ROWID;' +
      'BEGIN'
  )
  const report = [importSource(oldDbPath, 'old'), importSource(newDbPath, 'new')]
  db.exec('COMMIT')
  const check = db.prepare('PRAGMA integrity_check').get()
  if (check.integrity_check !== 'ok') throw new Error(JSON.stringify(check))
  db.close()
  renameSync(temporary, output)
  console.table(report)
  console.log(output)
} finally {
  if (db.isOpen) db.close()
  rmSync(temporary, { force: true })
}
