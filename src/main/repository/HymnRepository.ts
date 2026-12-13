import { FindHymn, FindHymnNumberAndTitle, FindKeywordFromHymn } from '@shared/types.js'
import { getHymnDB } from './getDB.js'
import { Hymn, HymnNumberAndTitle } from '@shared/models.js'

export const findHymn: FindHymn = async (hymnNumber: string) => {
  try {
    const db = getHymnDB('찬송가')

    const query = `SELECT * FROM Hymn WHERE hymn_number = ${hymnNumber}`
    const readQuery = db.prepare(query)
    const rowList = readQuery.all() as Hymn[]

    return Promise.resolve(rowList)
  } catch (err) {
    console.error(err)
    return Promise.resolve([])
  }
}

export const findKeywordFromHymn: FindKeywordFromHymn = async ({
  searchTarget,
  keywords,
  matchType,
  page = 1,
  pageSize = 500
}) => {
  try {
    const db = getHymnDB('찬송가')

    if (!keywords || keywords.length === 0) {
      throw new Error('Invalid keywords')
    }

    // both는 단어가 제목이나 가사 중 한쪽에 있으면 일치합니다.
    const targetColumn = searchTarget === 'title' || searchTarget === 'lyrics' ? searchTarget : null
    if (searchTarget !== 'title' && searchTarget !== 'lyrics' && searchTarget !== 'both') {
      throw new Error('Invalid searchTarget')
    }

    const searchTerms = keywords.filter((keyword) => keyword.trim() !== '')
    if (searchTerms.length === 0) throw new Error('Invalid keywords')

    const conditions = searchTerms.map(() =>
      targetColumn ? `${targetColumn} LIKE ?` : '(title LIKE ? OR lyrics LIKE ?)'
    )
    const patterns = searchTerms.flatMap((keyword) => {
      const pattern = `%${keyword}%`
      return targetColumn ? [pattern] : [pattern, pattern]
    })

    const whereSQL = matchType === 'any' ? conditions.join(' OR ') : conditions.join(' AND ')

    // 전체 개수 조회
    const countRow = db
      .prepare(`SELECT COUNT(*) as count FROM Hymn WHERE ${whereSQL}`)
      .get(...patterns) as {
      count: number | string
    }
    const totalCount = Number(countRow.count)
    const totalPages = Math.ceil(totalCount / pageSize)

    // 데이터 조회
    const offset = (page - 1) * pageSize
    const data = db
      .prepare(`SELECT * FROM Hymn WHERE ${whereSQL} ORDER BY id LIMIT ? OFFSET ?`)
      .all(...patterns, pageSize, offset) as Hymn[]

    return {
      data,
      totalCount,
      currentPage: page,
      totalPages
    }
  } catch (err) {
    console.log(err)
    return {
      data: [],
      totalCount: 0,
      currentPage: page,
      totalPages: 0
    }
  }
}

export const findHymnNumberAndTitle: FindHymnNumberAndTitle = async () => {
  try {
    const db = getHymnDB('찬송가')

    const stmt = db.prepare<[]>('SELECT hymn_number, title FROM Hymn')
    const rows = stmt.all() as HymnNumberAndTitle[]

    return Promise.resolve(rows.length ? rows : [])
  } catch (err) {
    return Promise.resolve([])
  }
}
