// Node 22.13+ : node scripts/import-strong.cjs <directory containing olddb.db and newdb.db>
const { DatabaseSync } = require('node:sqlite')
const path = require('node:path')
const root = path.resolve(__dirname, '../src/database')
const readOnly = { readOnly: true }
const lex = new DatabaseSync(path.join(root, 'lexicon/원어설명2.db'), readOnly)
const words = new Map(
  lex
    .prepare('SELECT code,word FROM Lexicon')
    .all()
    .map((r) => [r.code, r.word])
)
lex.close()
const out = new DatabaseSync(path.join(root, 'dictionary/성구사전.db'))
out.exec(
  'BEGIN; DROP TABLE IF EXISTS entries; DROP TABLE IF EXISTS passages; CREATE TABLE entries(code TEXT PRIMARY KEY, word TEXT, pronunciation TEXT, definition TEXT, synonyms TEXT); CREATE TABLE passages(code TEXT PRIMARY KEY, content TEXT)'
)
const entry = out.prepare('INSERT INTO entries VALUES(?,?,?,?,?)')
const passage = out.prepare(
  'INSERT INTO passages VALUES(?,?) ON CONFLICT(code) DO UPDATE SET content=rtrim(content,char(13)||char(10))||char(10)||excluded.content'
)
for (const [file, prefix] of [
  ['olddb.db', 'H'],
  ['newdb.db', 'G']
]) {
  const db = new DatabaseSync(path.join(process.argv[2], file), readOnly)
  for (const row of db.prepare('SELECT 코드,발음,해설내용,단어동의어목록 FROM 본문').iterate()) {
    const code = prefix + row.코드
    entry.run(
      code,
      words.get(code) || '',
      row.발음,
      (row.해설내용 || '').replaceAll('|', '\n'),
      row.단어동의어목록 || ''
    )
  }
  for (const row of db.prepare('SELECT 코드,성경본문 FROM dic').iterate()) {
    // Some keys include a Korean gloss after the number.
    const code = prefix + row.코드.replace(/\s*[가-힣]+$/u, '')
    passage.run(code, row.성경본문.trim())
  }
  db.close()
}
out.exec('COMMIT')
console.log(out.prepare("SELECT count(*) entries, sum(word='') missing FROM entries").get())
out.close()
