// Node 22.13+ : node scripts/build-theme-dictionary.cjs <dictionary> <lexicon> <extraction directory>
const { DatabaseSync } = require('node:sqlite')
const { join } = require('node:path')
const [source, lexicon, folder] = process.argv.slice(2)
const read = (file) => new DatabaseSync(file, { readOnly: true })
const db = read(source)
const target = 'src/database/theme/주제.db'
db.prepare('VACUUM INTO ?').run(target)
db.close()
const out = new DatabaseSync(target)
const lex = read(lexicon)
const words = new Map(
  lex
    .prepare('SELECT code,word FROM Lexicon')
    .all()
    .map((r) => [r.code, r.word])
)
lex.close()
out.exec(
  "BEGIN; ALTER TABLE entry ADD COLUMN original TEXT NOT NULL DEFAULT ''; CREATE INDEX verse_lookup ON verse(reference)"
)
const update = out.prepare('UPDATE entry SET original=?, definition=? WHERE testament=? AND code=?')
for (const [section, prefix] of [
  ['old', 'H'],
  ['new', 'G']
]) {
  const raw = read(join(folder, section + 'db.db'))
  const originals = new Map(
    raw
      .prepare('SELECT 코드,원어 FROM 본문')
      .all()
      .map((r) => [r.코드, r.원어])
  )
  raw.close()
  const lookup = (code) => words.get(prefix + code)
  const rows = out.prepare('SELECT code,definition FROM entry WHERE testament=?').all(section)
  for (const { code, definition } of rows) {
    if (!originals.get(code) || !lookup(code)) throw Error(prefix + code)
    const text = definition.replace(/%(\d+[a-z]?)/g, (token, id) => lookup(id) || token)
    update.run(lookup(code), text, section, code)
  }
  console.log(section, rows.length)
}
out.exec('COMMIT; VACUUM')
console.log(out.prepare('pragma integrity_check').get())
out.close()
