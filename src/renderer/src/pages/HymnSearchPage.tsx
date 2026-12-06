import { hymnSearchParamsAtom } from '@renderer/store'
import { Hymn } from '@shared/models'
import { FindKeywordFromHymnParams } from '@shared/types'
import { useAtom } from 'jotai'
import { useEffect, useRef, useState } from 'react'
import tw, { TwStyle } from 'twin.macro'
import Button from '@renderer/components/common/Button2'
import { LyricsRenderer } from '@renderer/components/hymn/HymnKeywordViewer'
import { IconChevronLeft, IconChevronRight, IconSearch } from '@tabler/icons-react'

const FIXED_INPUT_COUNT = 3
const AUTOCALL_DELAY_MS = 500
const PAGE_SIZE = 20

const normalizeKeywords = (keywords: string[] | undefined): string[] =>
  [0, 1, 2].map((index) => keywords?.[index] ?? '')

const stripLyrics = (lyrics: string): string =>
  lyrics
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')

const matchingLine = (
  hymn: Hymn,
  keywords: string[],
  target: FindKeywordFromHymnParams['searchTarget']
): string => {
  if (target === 'title') return ''
  const keys = keywords.map((keyword) => keyword.trim()).filter(Boolean)
  const lines = stripLyrics(hymn.lyrics || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  const found = lines.find((line) =>
    keys.some((keyword) => line.toLowerCase().includes(keyword.toLowerCase()))
  )
  const text = found ?? ''
  if (text.length <= 80) return text
  const lower = text.toLowerCase()
  const hit = keys
    .map((keyword) => lower.indexOf(keyword.toLowerCase()))
    .filter((index) => index >= 0)
    .sort((a, b) => a - b)[0]
  if (hit == null || hit < 24) return `${text.slice(0, 80)}…`
  const start = Math.max(0, hit - 20)
  return `${start > 0 ? '…' : ''}${text.slice(start, start + 80)}…`
}

const highlightText = (text: string, keywords: string[]): (string | JSX.Element)[] => {
  const indexed = keywords
    .map((word, slot) => ({ word: word.trim(), slot }))
    .filter((keyword) => keyword.word.length > 0)
    .sort((a, b) => b.word.length - a.word.length)
  if (!text || indexed.length === 0) return [text]

  const pattern = indexed
    .map((keyword) => keyword.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')
  const parts = text.split(new RegExp(`(${pattern})`, 'gi')).filter((part) => part !== '')
  return parts.map((part, index) => {
    const match = indexed.find((keyword) => keyword.word.toLowerCase() === part.toLowerCase())
    if (!match) return part
    const slotClass = ['text-rose-600', 'text-blue-600', 'text-purple-600'][match.slot]
    return (
      <span key={`${match.slot}-${index}`} className={`font-bold ${slotClass}`}>
        {part}
      </span>
    )
  })
}

const getKeywordInputStyle = (index: number): TwStyle[] => {
  const inputColors = [
    tw`border-rose-600 text-rose-600 focus:border-rose-600`,
    tw`border-blue-600 text-blue-600 focus:border-blue-600`,
    tw`border-purple-600 text-purple-600 focus:border-purple-600`
  ]

  return [
    tw`inline-flex justify-center items-center w-80pxr h-32pxr p-4pxr border-2 rounded-md text-center font-bold`,
    inputColors[index]
  ]
}

export default function HymnSearchPage(): JSX.Element {
  const [saved, setSaved] = useAtom(hymnSearchParamsAtom)
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const requestSeq = useRef(0)

  const [keywords, setKeywords] = useState(() => normalizeKeywords(saved.keywords))
  const [searchTarget, setSearchTarget] =
    useState<FindKeywordFromHymnParams['searchTarget']>('both')
  const [matchType, setMatchType] = useState<FindKeywordFromHymnParams['matchType']>('all')
  const [loading, setLoading] = useState(false)
  const [hymns, setHymns] = useState<Hymn[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageInput, setPageInput] = useState('1')
  const [searched, setSearched] = useState(false)
  const [searchedKeywords, setSearchedKeywords] = useState<string[]>([])
  const [selected, setSelected] = useState<Hymn | null>(null)

  const runSearch = async (
    nextKeywords: string[],
    nextTarget: FindKeywordFromHymnParams['searchTarget'],
    nextMatch: FindKeywordFromHymnParams['matchType'],
    nextPage: number,
    resetSelection: boolean
  ): Promise<void> => {
    const query = normalizeKeywords(nextKeywords).map((keyword) => keyword.trim())
    if (!query.some((keyword) => keyword !== '')) {
      requestSeq.current += 1
      setHymns([])
      setTotalCount(0)
      setTotalPages(0)
      setCurrentPage(1)
      setSearched(false)
      setSearchedKeywords([])
      setSelected(null)
      setLoading(false)
      return
    }

    if (resetSelection) setSelected(null)
    const seq = ++requestSeq.current
    const params: FindKeywordFromHymnParams = {
      searchTarget: nextTarget,
      matchType: nextMatch,
      keywords: query
    }
    setSaved(params)
    setLoading(true)
    try {
      const result = await window.context.findKeywordFromHymn({
        ...params,
        page: nextPage,
        pageSize: PAGE_SIZE
      })
      if (seq !== requestSeq.current) return
      setHymns(result.data)
      setTotalCount(result.totalCount)
      setTotalPages(result.totalPages)
      setCurrentPage(result.currentPage)
      setSearchedKeywords(query)
      setSearched(true)
    } finally {
      if (seq === requestSeq.current) setLoading(false)
    }
  }

  const scheduleSearch = (
    nextKeywords: string[],
    nextTarget: FindKeywordFromHymnParams['searchTarget'],
    nextMatch: FindKeywordFromHymnParams['matchType']
  ): void => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    const hasKeyword = nextKeywords.some((keyword) => keyword.trim() !== '')
    if (!hasKeyword) {
      void runSearch(nextKeywords, nextTarget, nextMatch, 1, true)
      return
    }
    debounceTimerRef.current = setTimeout(() => {
      void runSearch(nextKeywords, nextTarget, nextMatch, 1, true)
    }, AUTOCALL_DELAY_MS)
  }

  const handleKeywordChange = (index: number, value: string): void => {
    const next = [...keywords]
    next[index] = value
    setKeywords(next)
    scheduleSearch(next, searchTarget, matchType)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>, index: number): void => {
    if (event.key === 'Enter') {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
      void runSearch(keywords, searchTarget, matchType, 1, true)
      return
    }

    const input = event.currentTarget
    const cursorPosition = input.selectionStart || 0
    const valueLength = input.value.length

    if (event.key === 'ArrowLeft' && cursorPosition === 0) {
      event.preventDefault()
      const prevIndex = index === 0 ? FIXED_INPUT_COUNT - 1 : index - 1
      inputRefs.current[prevIndex]?.focus()
      const length = inputRefs.current[prevIndex]?.value.length || 0
      inputRefs.current[prevIndex]?.setSelectionRange(length, length)
      return
    }

    if (event.key === 'ArrowRight' && cursorPosition === valueLength) {
      event.preventDefault()
      const nextIndex = index === FIXED_INPUT_COUNT - 1 ? 0 : index + 1
      inputRefs.current[nextIndex]?.focus()
      inputRefs.current[nextIndex]?.setSelectionRange(0, 0)
    }
  }

  const changeOption = (
    nextTarget: FindKeywordFromHymnParams['searchTarget'],
    nextMatch: FindKeywordFromHymnParams['matchType']
  ): void => {
    setSearchTarget(nextTarget)
    setMatchType(nextMatch)
    scheduleSearch(keywords, nextTarget, nextMatch)
  }

  useEffect(() => {
    setPageInput(String(currentPage))
  }, [currentPage])

  const goToEnteredPage = (raw: string): void => {
    const parsed = Number(raw)
    if (!Number.isInteger(parsed) || parsed < 1) {
      setPageInput(String(currentPage))
      return
    }
    const nextPage = Math.min(parsed, Math.max(totalPages, 1))
    setPageInput(String(nextPage))
    if (nextPage === currentPage) return
    void runSearch(keywords, searchTarget, matchType, nextPage, false)
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      inputRefs.current[0]?.focus()
      inputRefs.current[0]?.select()
    }, 0)
    if (keywords.some((keyword) => keyword.trim() !== '')) {
      scheduleSearch(keywords, searchTarget, matchType)
    }
    return () => {
      clearTimeout(timer)
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    }
  }, [])

  return (
    <div className="flex flex-col h-screen bg-white text-gray-900">
      <div className="shrink-0 space-y-8pxr px-16pxr py-12pxr border-b border-gray-200">
        <div className="flex items-center shrink-0 w-fit gap-8pxr">
          {[0, 1, 2].map((index) => (
            <input
              key={index}
              ref={(element) => {
                inputRefs.current[index] = element
              }}
              type="text"
              value={keywords[index] || ''}
              aria-label={`검색어 ${index + 1}`}
              onChange={(event) => handleKeywordChange(index, event.target.value)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              css={getKeywordInputStyle(index)}
            />
          ))}
          <Button
            type="button"
            size="icon"
            title="찾기"
            onClick={() => {
              if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
              void runSearch(keywords, searchTarget, matchType, 1, true)
            }}
          >
            <IconSearch size={18} />
          </Button>
        </div>
        <div className="flex flex-wrap gap-4pxr">
          <OptionButton
            active={searchTarget === 'title'}
            title="제목에서 찾기"
            onClick={() => changeOption('title', matchType)}
          >
            제목
          </OptionButton>
          <OptionButton
            active={searchTarget === 'lyrics'}
            title="가사에서 찾기"
            onClick={() => changeOption('lyrics', matchType)}
          >
            가사
          </OptionButton>
          <OptionButton
            active={searchTarget === 'both'}
            title="제목과 가사에서 찾기"
            onClick={() => changeOption('both', matchType)}
          >
            제목 + 가사
          </OptionButton>
          <OptionButton
            active={matchType === 'all'}
            title="입력한 단어를 모두 포함"
            onClick={() => changeOption(searchTarget, 'all')}
          >
            모두 포함
          </OptionButton>
          <OptionButton
            active={matchType === 'any'}
            title="입력한 단어 중 하나라도 포함"
            onClick={() => changeOption(searchTarget, 'any')}
          >
            하나라도 포함
          </OptionButton>
        </div>
      </div>

      <div className="flex flex-1 min-h-0">
        <div className="flex flex-col w-[42%] min-w-0 border-r border-gray-200">
          <div className="px-16pxr py-8pxr text-xs text-gray-500 shrink-0">
            {loading && '검색 중'}
            {!loading && searched && `${totalCount}개의 검색 결과`}
            {!loading && !searched && '검색어를 입력하면 결과가 표시됩니다.'}
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto">
            {!loading && searched && hymns.length === 0 && (
              <p className="px-16pxr py-12pxr text-sm">해당하는 찬송가가 없습니다.</p>
            )}
            {hymns.map((hymn) => {
              const line = matchingLine(hymn, searchedKeywords, searchTarget)
              const active = selected?.hymn_number === hymn.hymn_number
              return (
                <button
                  key={hymn.hymn_number}
                  type="button"
                  className={`block w-full text-left px-16pxr py-8pxr border-b border-gray-100 hover:bg-gray-100 ${
                    active ? 'bg-blue-50' : ''
                  }`}
                  onClick={() => setSelected(hymn)}
                >
                  <div className="font-bold truncate">
                    {highlightText(`${hymn.hymn_number}. ${hymn.title}`, searchedKeywords)}
                  </div>
                  {line && (
                    <div className="text-sm text-gray-600 truncate">
                      {highlightText(line, searchedKeywords)}
                    </div>
                  )}
                </button>
              )
            })}
          </div>
          {totalPages > 1 && (
            <div className="flex shrink-0 min-w-0 items-center justify-between gap-8pxr border-t border-gray-200 px-8pxr py-4pxr">
              <Button
                type="button"
                size="icon"
                title="이전 페이지"
                disabled={currentPage <= 1}
                onClick={() => {
                  void runSearch(keywords, searchTarget, matchType, currentPage - 1, false)
                }}
              >
                <IconChevronLeft size={18} />
              </Button>
              <label className="flex min-w-0 items-center justify-center gap-4pxr text-sm">
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="페이지 번호"
                  title="페이지 번호를 입력하고 Enter를 누르세요."
                  value={pageInput}
                  onChange={(event) => setPageInput(event.target.value)}
                  onBlur={() => goToEnteredPage(pageInput)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter') return
                    event.preventDefault()
                    goToEnteredPage(pageInput)
                  }}
                  className="w-48pxr h-32pxr px-4pxr border border-gray-300 rounded-md text-center"
                />
                <span className="shrink-0">/ {totalPages}</span>
              </label>
              <Button
                type="button"
                size="icon"
                title="다음 페이지"
                disabled={currentPage >= totalPages}
                onClick={() => {
                  void runSearch(keywords, searchTarget, matchType, currentPage + 1, false)
                }}
              >
                <IconChevronRight size={18} />
              </Button>
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 overflow-y-auto p-16pxr">
          {selected == null ? (
            <p className="text-sm text-gray-500">목록에서 찬송가를 선택하면 가사가 표시됩니다.</p>
          ) : (
            <div className="space-y-12pxr">
              <div className="flex items-start justify-between gap-12pxr">
                <h2 className="font-bold">
                  {selected.hymn_number}. {selected.title}
                </h2>
                <Button
                  type="button"
                  size="sm"
                  className="shrink-0"
                  onClick={() => void window.context.showHymnInHymnWindow(selected.hymn_number)}
                >
                  새찬송가에서 열기
                </Button>
              </div>
              <LyricsRenderer
                hymnNumber={Number(selected.hymn_number)}
                lyrics={selected.lyrics}
                keywords={searchedKeywords}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function OptionButton({
  active,
  title,
  onClick,
  children
}: {
  active: boolean
  title: string
  onClick: () => void
  children: string
}): JSX.Element {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`px-8pxr py-2pxr rounded-md border text-sm ${
        active ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300'
      }`}
    >
      {children}
    </button>
  )
}
