import { fetchHymns } from '@renderer/api/hymn'
import Button from '@renderer/components/common/Button2'
import HymnSearchStylesModal from '@renderer/components/hymn/HymnSearchStylesModal'
import { LyricsRenderer } from '@renderer/components/hymn/HymnKeywordViewer'
import { hymnSearchParamsAtom, hymnSearchStylesAtom, hymnSearchViewModeAtom } from '@renderer/store'
import ModalPortal from '@renderer/utils/ModalPortal'
import { IconChevronLeft, IconChevronRight, IconSearch, IconSettings } from '@tabler/icons-react'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { Hymn } from '@shared/models'
import { FindKeywordFromHymnParams } from '@shared/types'
import { useAtom, useAtomValue } from 'jotai'
import { useEffect, useRef, useState } from 'react'
import { Virtuoso } from 'react-virtuoso'
import tw, { TwStyle } from 'twin.macro'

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
  const [search, setSearch] = useAtom(hymnSearchParamsAtom)
  const [viewMode, setViewMode] = useAtom(hymnSearchViewModeAtom)
  const styles = useAtomValue(hymnSearchStylesAtom)
  const lyricsStyle = {
    backgroundColor: styles.lyrics.backgroundColor,
    color: styles.lyrics.textColor
  }
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [keywords, setKeywords] = useState(() => normalizeKeywords(search.keywords))
  const [searchTarget, setSearchTarget] = useState(search.searchTarget)
  const [matchType, setMatchType] = useState(search.matchType)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageInput, setPageInput] = useState('1')
  const [selected, setSelected] = useState<Hymn | null>(null)
  const [openStyles, setOpenStyles] = useState(false)

  const hasSearch = search.keywords.some((keyword) => keyword.trim() !== '')
  const isInfinite = viewMode === 'infinite'
  const pagedQuery = useQuery({
    queryKey: ['hymn-search', 'pages', search, currentPage],
    queryFn: () => fetchHymns({ ...search, pageParam: currentPage, pageSize: PAGE_SIZE }),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === search ? previous : undefined,
    staleTime: 60_000,
    enabled: hasSearch && !isInfinite
  })
  const infiniteQuery = useInfiniteQuery({
    queryKey: ['hymn-search', 'infinite', search],
    queryFn: ({ pageParam }) => fetchHymns({ ...search, pageParam, pageSize: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.currentPage < lastPage.totalPages ? lastPage.currentPage + 1 : undefined,
    staleTime: 60_000,
    enabled: hasSearch && isInfinite
  })

  const result = isInfinite ? infiniteQuery.data?.pages[0] : pagedQuery.data
  const totalPages = pagedQuery.data?.totalPages ?? 0
  const loading = hasSearch && (isInfinite ? infiniteQuery.isPending : pagedQuery.isPending)
  const searchFailed =
    hasSearch && !result && (isInfinite ? infiniteQuery.isError : pagedQuery.isError)
  const status = loading
    ? '검색 중'
    : searchFailed
      ? '검색 결과를 불러오지 못했습니다.'
      : result
        ? `${result.totalCount.toLocaleString()}개의 검색 결과`
        : '검색어를 입력하면 결과가 표시됩니다.'

  const submitSearch = (
    nextKeywords: string[],
    nextTarget: FindKeywordFromHymnParams['searchTarget'],
    nextMatch: FindKeywordFromHymnParams['matchType']
  ): void => {
    if (debounceTimerRef.current !== null) clearTimeout(debounceTimerRef.current)
    debounceTimerRef.current = null
    setCurrentPage(1)
    setPageInput('1')
    setSelected(null)
    setSearch({
      keywords: normalizeKeywords(nextKeywords).map((keyword) => keyword.trim()),
      searchTarget: nextTarget,
      matchType: nextMatch
    })
  }

  const scheduleSearch = (
    nextKeywords: string[],
    nextTarget: FindKeywordFromHymnParams['searchTarget'],
    nextMatch: FindKeywordFromHymnParams['matchType']
  ): void => {
    if (debounceTimerRef.current !== null) clearTimeout(debounceTimerRef.current)
    if (!nextKeywords.some((keyword) => keyword.trim() !== '')) {
      submitSearch(nextKeywords, nextTarget, nextMatch)
      return
    }
    debounceTimerRef.current = setTimeout(() => {
      submitSearch(nextKeywords, nextTarget, nextMatch)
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
      submitSearch(keywords, searchTarget, matchType)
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
    setCurrentPage(nextPage)
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      inputRefs.current[0]?.focus()
      inputRefs.current[0]?.select()
    }, 0)
    return () => {
      clearTimeout(timer)
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    }
  }, [])

  return (
    <div className="flex flex-col h-screen bg-white text-gray-900">
      <div className="shrink-0 space-y-8pxr px-16pxr py-12pxr border-b border-gray-200">
        <div className="flex flex-wrap items-center gap-8pxr">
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
              submitSearch(keywords, searchTarget, matchType)
            }}
          >
            <IconSearch size={18} />
          </Button>
          <Button
            type="button"
            size="icon"
            title="배경·글자 색"
            aria-label="배경·글자 색"
            className="ml-auto"
            onClick={() => setOpenStyles(true)}
          >
            <IconSettings size={18} />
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
          <div role="group" aria-label="보기 방식" className="ml-auto flex flex-wrap gap-4pxr">
            <OptionButton
              active={!isInfinite}
              title="페이지로 보기"
              onClick={() => setViewMode('paged')}
            >
              페이징
            </OptionButton>
            <OptionButton
              active={isInfinite}
              title="무한 스크롤로 보기"
              onClick={() => setViewMode('infinite')}
            >
              무한 스크롤
            </OptionButton>
          </div>
        </div>
      </div>

      {isInfinite ? (
        <section
          aria-label="무한 스크롤 결과"
          className="flex min-h-0 flex-1 flex-col"
          style={lyricsStyle}
        >
          <div
            className="shrink-0 border-b border-current/20 px-16pxr py-8pxr text-xs opacity-75"
            role="status"
          >
            {status}
          </div>
          {result?.totalCount === 0 && (
            <p className="p-16pxr text-sm">해당하는 찬송가가 없습니다.</p>
          )}
          {infiniteQuery.data && result && result.totalCount > 0 && (
            <Virtuoso
              key={JSON.stringify(search)}
              className="min-h-0 flex-1"
              data={infiniteQuery.data.pages.flatMap((page) => page.data)}
              computeItemKey={(_, hymn) => hymn.hymn_number}
              endReached={() => {
                if (
                  infiniteQuery.hasNextPage &&
                  !infiniteQuery.isFetching &&
                  !infiniteQuery.isFetchNextPageError
                ) {
                  void infiniteQuery.fetchNextPage()
                }
              }}
              itemContent={(index, hymn) => (
                <div className="px-16pxr">
                  {index > 0 && <hr className="border-current opacity-20" />}
                  <HymnResultDetails hymn={hymn} keywords={search.keywords} />
                </div>
              )}
            />
          )}
          {infiniteQuery.isFetchingNextPage && (
            <p className="shrink-0 px-16pxr py-8pxr text-sm" role="status">
              더 불러오는 중…
            </p>
          )}
          {infiniteQuery.isFetchNextPageError && (
            <div className="flex shrink-0 items-center gap-8pxr px-16pxr py-8pxr text-sm">
              다음 결과를 불러오지 못했습니다.
              <Button type="button" size="sm" onClick={() => void infiniteQuery.fetchNextPage()}>
                다시 시도
              </Button>
            </div>
          )}
        </section>
      ) : (
        <div className="flex flex-1 min-h-0">
          <section
            aria-label="검색 결과 목록"
            className="flex w-[42%] min-w-0 flex-col border-r border-current/20"
            style={{ backgroundColor: styles.list.backgroundColor, color: styles.list.textColor }}
          >
            <div className="shrink-0 px-16pxr py-8pxr text-xs opacity-75" role="status">
              {status}
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto">
              {result?.totalCount === 0 && (
                <p className="px-16pxr py-12pxr text-sm">해당하는 찬송가가 없습니다.</p>
              )}
              {pagedQuery.data?.data.map((hymn) => {
                const line = matchingLine(hymn, search.keywords, search.searchTarget)
                const active = selected?.hymn_number === hymn.hymn_number
                return (
                  <button
                    key={hymn.hymn_number}
                    type="button"
                    aria-pressed={active}
                    className={`block w-full border-b border-current/10 px-16pxr py-8pxr text-left hover:bg-current/5 ${
                      active ? 'bg-blue-500/10' : ''
                    }`}
                    onClick={() => setSelected(hymn)}
                  >
                    <div className="truncate font-bold">
                      {highlightText(`${hymn.hymn_number}. ${hymn.title}`, search.keywords)}
                    </div>
                    {line && (
                      <div className="truncate text-sm opacity-80">
                        {highlightText(line, search.keywords)}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
            {totalPages > 1 && (
              <div className="flex shrink-0 min-w-0 items-center justify-between gap-8pxr border-t border-current/20 px-8pxr py-4pxr">
                <Button
                  type="button"
                  size="icon"
                  title="이전 페이지"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage(currentPage - 1)}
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
                    className="w-48pxr h-32pxr px-4pxr border border-current/30 rounded-md bg-transparent text-center"
                  />
                  <span className="shrink-0">/ {totalPages}</span>
                </label>
                <Button
                  type="button"
                  size="icon"
                  title="다음 페이지"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage(currentPage + 1)}
                >
                  <IconChevronRight size={18} />
                </Button>
              </div>
            )}
          </section>

          <section
            aria-label="찬송가 가사"
            className="flex-1 min-w-0 overflow-y-auto px-16pxr"
            style={lyricsStyle}
          >
            {selected === null ? (
              <p className="py-16pxr text-sm opacity-75">
                목록에서 찬송가를 선택하면 가사가 표시됩니다.
              </p>
            ) : (
              <HymnResultDetails hymn={selected} keywords={search.keywords} />
            )}
          </section>
        </div>
      )}
      {openStyles && (
        <ModalPortal>
          <HymnSearchStylesModal onClose={() => setOpenStyles(false)} />
        </ModalPortal>
      )}
    </div>
  )
}

function HymnResultDetails({ hymn, keywords }: { hymn: Hymn; keywords: string[] }): JSX.Element {
  return (
    <article className="space-y-12pxr py-16pxr">
      <div className="flex items-start justify-between gap-12pxr">
        <h2 className="min-w-0 break-words font-bold">
          {highlightText(`${hymn.hymn_number}. ${hymn.title}`, keywords)}
        </h2>
        <Button
          type="button"
          size="sm"
          className="shrink-0 whitespace-nowrap"
          onClick={() => void window.context.showHymnInHymnWindow(hymn.hymn_number)}
        >
          새찬송가에서 열기
        </Button>
      </div>
      <LyricsRenderer
        hymnNumber={Number(hymn.hymn_number)}
        lyrics={hymn.lyrics}
        keywords={keywords}
      />
    </article>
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
      aria-pressed={active}
      onClick={onClick}
      className={`px-8pxr py-2pxr rounded-md border text-sm ${
        active ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300'
      }`}
    >
      {children}
    </button>
  )
}
