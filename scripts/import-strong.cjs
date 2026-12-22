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

// 단어목록 uses visual-order Hebrew and Greek font keystrokes.
const greek = {
  ...Object.fromEntries(
    Array.from('abgdezhqiklmnxoprstufcyw').map((ch, i) => [ch, 'αβγδεζηθικλμνξοπρστυφχψω'[i]])
  ),
  '"': 'ς',
  j: '\u0313',
  J: '\u0314',
  v: '\u0301',
  "'": '\u0342',
  ';': '\u0300',
  '[': '\u0313\u0301',
  '{': '\u0314\u0301',
  '\\': '\u0313\u0342',
  '|': '\u0314\u0342',
  '/': '\u0345',
  '>': '\u0308',
  '&': '\u0314\u0342'
}
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
function decodeGreek(raw) {
  return raw
    .replace(/^"(.+)"""$/, '$1"')
    .replace(/^([!@])([A-Z])/, (_, mark, ch) => ch + (mark === '!' ? 'j' : 'J'))
    .replace(/./gu, (ch) => greek[ch] ?? greek[ch.toLowerCase()]?.toUpperCase() ?? ch)
    .normalize('NFC')
}
const hebrew = {
  a: 'א',
  b: 'ב',
  g: 'ג',
  d: 'ד',
  h: 'ה',
  w: 'ו',
  z: 'ז',
  j: 'ח',
  f: 'ט',
  y: 'י',
  k: 'כ',
  l: 'ל',
  m: 'מ',
  n: 'נ',
  s: 'ס',
  '[': 'ע',
  p: 'פ',
  x: 'צ',
  q: 'ק',
  r: 'ר',
  v: 'שׁ',
  c: 'שׂ',
  t: 'ת',
  '!': 'ם',
  '@': 'ן',
  '#': 'ץ',
  $: 'ך',
  '&': 'ך',
  '^': 'ךְ',
  W: 'וּ',
  '/': 'וֹ',
  ';': 'ָ',
  "'": 'ַ',
  '"': 'ַ',
  ':': 'ָ',
  ']': 'ְ',
  i: 'ִ',
  I: 'ִ',
  e: 'ֵ',
  E: 'ֵ',
  '?': 'ֵ',
  ',': 'ֶ',
  '<': 'ֶ',
  o: 'ֹ',
  u: 'ֻ',
  '}': 'ֲ',
  '>': 'ֱ'
}
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
function decodeHebrew(raw) {
  let result = '',
    points = ''
  for (const ch of Array.from(raw).reverse()) {
    if (/['":;,\]iIeE?<ou}>]/.test(ch)) {
      points += hebrew[ch]
      continue
    }
    result +=
      (hebrew[ch] ?? (hebrew[ch.toLowerCase()] ? hebrew[ch.toLowerCase()] + 'ּ' : ch)) + points
    points = ''
  }
  return (result + points).normalize('NFC')
}

// Exceptions in the source, scoped to the entry containing each reference.
const corrections = {
  H1: { '아보트(%)': '아보트(%1)', '아브(1$)': '아브($1)' },
  H14: { $8985: '$3985' },
  H4131: { $7272l: '$7272' },
  H981: { '% 981': '%981' },
  H8525: { '탈람(%   :': '탈람(תלם:' },
  G292: { '%1067': 'ἀμύνω' },
  G386: { '%5029': 'ἀναβιόω' },
  G405: { '%50:': 'ἀνδράποδον:' },
  G1398: { $5647: '$H5647' },
  G1549: { $3211: '$H3211' },
  G1587: { $3615: '$H3615', $8552: '$H8552' },
  G1715: { $6799: '$1799' },
  G1885: { '%1065': 'ἔπαρχος' },
  G2190: { '%1066': 'ἔχθος', '%4171': 'πόλεμος' },
  G2585: { '카펠로스(%:': '카펠로스(κάπηλος:' },
  G2601: { '%229:': 'βαίνω:' },
  G3887: { '%3306': 'μένω' },
  G3925: { '파렘발로(% :': '파렘발로(παρεμβάλλω :' },
  G4561: { '%:1064': '%1064' },
  G4765: { '스트루도스(%:': '스트루도스(στρουθός:' },
  G4862: { $4862n: '$4862' }
}
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
function expandDefinition(code, raw, extra) {
  let text = raw.replaceAll('|', '\n')
  for (const [from, to] of Object.entries(corrections[code] ?? {})) text = text.replaceAll(from, to)
  return text.replace(/([$%])([HG]?)(\d+[a-z]?)/g, (token, kind, lang, id) => {
    const key = (lang || code[0]) + id
    const word =
      kind === '%' ? extra.get(id) : words.get(key) ?? words.get(key.replace(/[ab]$/, ''))
    if (!word) throw new Error(code + ' unknown word ' + token)
    return kind === '%' ? word : word + ', ' + id
  })
}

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
  const extra = new Map(
    db
      .prepare('SELECT 코드,원어 FROM 단어목록')
      .all()
      .map((r) => [r.코드, prefix === 'G' ? decodeGreek(r.원어) : decodeHebrew(r.원어)])
  )
  for (const row of db.prepare('SELECT 코드,발음,해설내용,단어동의어목록 FROM 본문').iterate()) {
    const code = prefix + row.코드
    entry.run(
      code,
      words.get(code) || '',
      row.발음,
      expandDefinition(code, row.해설내용 || '', extra),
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
