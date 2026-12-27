import useSearchBible from '@renderer/hooks/useSearchBible'
import { panelTextSizeAtom } from '@renderer/store'
import type {
  BibleDictionaryBook,
  BibleDictionaryEntry,
  BibleDictionaryOccurrence,
  BibleDictionaryReference,
  BibleDictionaryTestament,
  BibleDictionaryTopic,
  FindBibleDictionaryReference
} from '@shared/types'
import { BIBLE_DICTIONARY_VERSION } from '@shared/constants'
import { skipToken, useQuery } from '@tanstack/react-query'
import { useAtomValue } from 'jotai'
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode
} from 'react'
import CustomSelect from '../common/CustomSelect'
import { Panel, PanelGroup, type ImperativePanelGroupHandle } from 'react-resizable-panels'
import RowResizeHandle from '../common/RowResizeHandle'
import { Virtuoso } from 'react-virtuoso'
import tw, { css } from 'twin.macro'
import type { ResolvedPanelColors } from '@renderer/utils/panelUtils'

const TESTAMENTS: Array<{ value: BibleDictionaryTestament; label: string }> = [
  { value: 'old', label: '구약' },
  { value: 'new', label: '신약' }
]

const BROWSE_MODES = [
  { key: 'topic', value: 'topic', text: '주제별' },
  { key: 'book', value: 'book', text: '권별' }
]

const panelLayout = css`
  container-type: inline-size;

  .dictionary-topics {
    width: clamp(9rem, 34%, 16rem);
  }

  .dictionary-back {
    display: none;
  }

  .dictionary-search {
    flex: 1 1 12rem;
    max-width: 100%;
    min-width: min(100%, 12rem);
  }

  @container (max-width: 25rem) {
    .dictionary-topics {
      width: 100%;
      border-right: 0;
    }

    [data-show-list='false'] .dictionary-topics,
    [data-show-list='true'] .dictionary-entry {
      display: none;
    }

    .dictionary-back {
      display: block;
    }
  }
`

type DictionaryReferenceSelection = {
  topicId: number
  citation: BibleDictionaryReference
}

type DictionaryViewState = {
  testament: BibleDictionaryTestament
  byBook: boolean
  bookId?: number
  keyword: string
  selectedId: number | null
  reference: DictionaryReferenceSelection | null
  showList: boolean
}

const dictionaryViews = new Map<string, DictionaryViewState>()
const dictionaryDefinitionSizes = new Map<string, number>()

type BibleDictionaryPanelProps = {
  panelId: string
  backgroundColor: string
  textColor: string
  definitionColors: ResolvedPanelColors
  occurrenceColors: ResolvedPanelColors
}

export function paneStyle(colors: ResolvedPanelColors): CSSProperties & {
  '--panel-accent-1': string
  '--panel-accent-2': string
} {
  return {
    backgroundColor: colors.backgroundColor,
    color: colors.textColor,
    '--panel-accent-1': colors.accent1Color,
    '--panel-accent-2': colors.accent2Color
  }
}

export default function BibleDictionaryPanel({
  panelId,
  backgroundColor,
  textColor,
  definitionColors,
  occurrenceColors
}: BibleDictionaryPanelProps): JSX.Element {
  const panelTextSize = useAtomValue(panelTextSizeAtom)
  const goToVerse = useSearchBible()
  const remembered = dictionaryViews.get(panelId)
  const definitionSize = useRef(dictionaryDefinitionSizes.get(panelId) ?? 60)
  const definitionGroupRef = useRef<ImperativePanelGroupHandle>(null)
  const [testament, setTestament] = useState<BibleDictionaryTestament>(
    remembered?.testament ?? 'old'
  )
  const [byBook, setByBook] = useState(remembered?.byBook ?? false)
  const [bookId, setBookId] = useState<number | undefined>(remembered?.bookId)
  const [keyword, setKeyword] = useState(remembered?.keyword ?? '')
  const [selectedId, setSelectedId] = useState<number | null>(remembered?.selectedId ?? null)
  const [reference, setReference] = useState<DictionaryReferenceSelection | null>(
    remembered?.reference ?? null
  )
  const [showList, setShowList] = useState(remembered?.showList ?? true)

  useEffect(() => {
    dictionaryViews.set(panelId, {
      testament,
      byBook,
      bookId,
      keyword,
      selectedId,
      reference,
      showList
    })
  }, [panelId, testament, byBook, bookId, keyword, selectedId, reference, showList])
  const deferredKeyword = useDeferredValue(keyword.trim().toLowerCase())
  const booksQuery = useQuery({
    queryKey: ['bible-dictionary-books', testament],
    queryFn: byBook
      ? (): Promise<BibleDictionaryBook[]> => window.context.listBibleDictionaryBooks(testament)
      : skipToken,
    staleTime: Infinity,
    retry: false
  })
  const activeBookId = byBook ? bookId ?? booksQuery.data?.[0]?.id : undefined
  const bookItems = useMemo(
    () =>
      booksQuery.data?.map(({ id, name }) => ({
        key: String(id),
        value: String(id),
        text: name
      })) ?? [],
    [booksQuery.data]
  )
  const topicsQuery = useQuery({
    queryKey: ['bible-dictionary-topics', testament, activeBookId],
    queryFn:
      byBook && activeBookId === undefined
        ? skipToken
        : (): Promise<BibleDictionaryTopic[]> =>
            window.context.listBibleDictionaryTopics(testament, activeBookId),
    staleTime: Infinity,
    retry: false
  })

  const topics = useMemo(() => {
    const codePrefix = testament === 'old' ? 'h' : 'g'
    const codeQuery = /^([hg])?0*(\d+[a-z]?)$/.exec(deferredKeyword)
    return (
      topicsQuery.data?.filter(({ title, code }) => {
        if (codeQuery?.[1]) return codeQuery[1] === codePrefix && codeQuery[2] === code
        return title.toLowerCase().includes(deferredKeyword) || codeQuery?.[2] === code
      }) ?? []
    )
  }, [deferredKeyword, testament, topicsQuery.data])

  const activeId = topics.find(({ id }) => id === selectedId)?.id ?? topics[0]?.id
  const entryQuery = useQuery({
    queryKey: ['bible-dictionary-entry', activeId],
    queryFn:
      activeId === undefined
        ? skipToken
        : (): Promise<BibleDictionaryEntry | null> =>
            window.context.findBibleDictionaryEntry(activeId),
    staleTime: Infinity,
    retry: false
  })
  const entry = entryQuery.data
  const activeReference = reference?.topicId === entry?.id ? reference?.citation : undefined
  const referenceQuery = useQuery({
    queryKey: ['bible-dictionary-reference', activeId, activeReference?.position],
    queryFn:
      activeId === undefined || !activeReference
        ? skipToken
        : (): ReturnType<FindBibleDictionaryReference> =>
            window.context.findBibleDictionaryReference(activeId, activeReference.position),
    staleTime: Infinity,
    retry: false
  })

  function selectTestament(value: BibleDictionaryTestament): void {
    if (value === testament) return
    setTestament(value)
    setBookId(undefined)
    setKeyword('')
    setSelectedId(null)
    setReference(null)
    setShowList(true)
  }

  function selectTopic(topic: BibleDictionaryTopic): void {
    setSelectedId(topic.id)
    setReference(null)
    setShowList(false)
  }

  return (
    <section
      aria-label={BIBLE_DICTIONARY_VERSION}
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
      css={panelLayout}
      style={{ backgroundColor, color: textColor, fontSize: panelTextSize }}
    >
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-current/20 px-2 py-1">
        <div role="group" aria-label="성경 구분" className="flex shrink-0 gap-1">
          {TESTAMENTS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={testament === value}
              css={[
                tw`inline-flex h-32pxr items-center rounded-md border border-solid border-gray-400 bg-white px-2 text-sm text-gray-900 hover:border-blue-500 hover:bg-blue-50`,
                testament === value &&
                  tw`border-transparent bg-gradient-to-r from-blue-500 via-blue-600 to-blue-700 text-white shadow-[0_2px_4px_-1px] shadow-blue-500/30 hover:border-transparent hover:from-blue-600 hover:via-blue-700 hover:to-blue-800 hover:shadow-blue-500/40`
              ]}
              onClick={() => selectTestament(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="shrink-0">
          <CustomSelect
            value={byBook ? 'book' : 'topic'}
            itemList={BROWSE_MODES}
            setValue={(value) => {
              setByBook(value === 'book')
              setSelectedId(null)
              setReference(null)
              setShowList(true)
            }}
          />
        </div>
        {byBook && activeBookId !== undefined && (
          <div className="shrink-0">
            <CustomSelect
              value={String(activeBookId)}
              itemList={bookItems}
              setValue={(value) => {
                setBookId(Number(value))
                setSelectedId(null)
                setReference(null)
                setShowList(true)
              }}
            />
          </div>
        )}
        <input
          type="search"
          aria-label="단어 또는 코드 검색"
          placeholder="단어 또는 코드 검색"
          className="dictionary-search h-32pxr rounded-md border-2 border-blue-500 bg-white px-2 text-sm text-gray-900 shadow-sm placeholder:text-gray-400"
          value={keyword}
          onChange={(event) => {
            setKeyword(event.target.value)
            setShowList(true)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing && topics[0]) {
              selectTopic(topics[0])
            }
          }}
        />
      </div>

      <div className="flex min-h-0 flex-1" data-show-list={showList}>
        <div className="dictionary-topics shrink-0 border-r border-current/20">
          {topicsQuery.isError || (byBook && booksQuery.isError) ? (
            <p role="alert" className="p-2 text-sm">
              용어 목록을 불러오지 못했습니다.
            </p>
          ) : topicsQuery.isPending ? (
            <p role="status" className="p-2 text-sm">
              용어 목록을 불러오는 중…
            </p>
          ) : topics.length === 0 ? (
            <p role="status" className="p-2 text-sm">
              검색 결과가 없습니다.
            </p>
          ) : (
            <Virtuoso
              key={`${testament}:${activeBookId ?? ''}:${deferredKeyword}`}
              aria-label="용어 목록"
              data={topics}
              computeItemKey={(_, topic) => topic.id}
              itemContent={(_, topic) => (
                <button
                  type="button"
                  aria-pressed={activeId === topic.id}
                  css={[
                    tw`mx-1pxr my-1pxr flex w-[calc(100%-2px)] items-center justify-between gap-2 min-h-28pxr px-6pxr rounded-md text-left select-none cursor-pointer transition-colors duration-150 hover:font-bold hover:text-red-600 aria-pressed:font-bold aria-pressed:text-red-600`,
                    testament === 'old'
                      ? tw`bg-green-100 text-green-900 hover:bg-green-200 aria-pressed:bg-green-200`
                      : tw`bg-rose-100 text-rose-900 hover:bg-rose-200 aria-pressed:bg-rose-200`
                  ]}
                  onClick={() => selectTopic(topic)}
                >
                  <span className="min-w-0 break-words">{topic.title}</span>
                  {topic.code && <span className="shrink-0 text-[11px]">{topic.code}</span>}
                </button>
              )}
            />
          )}
        </div>

        <div className="dictionary-entry flex min-h-0 min-w-0 flex-1 flex-col">
          <button
            type="button"
            className="dictionary-back shrink-0 self-end px-3 py-1 text-sm underline"
            onClick={() => setShowList(true)}
          >
            주제 목록
          </button>
          {activeId === undefined ? (
            <p className="px-3 py-2 text-sm">목록에서 용어를 선택하세요.</p>
          ) : entryQuery.isError || entry === null ? (
            <p role="alert" className="px-3 py-2 text-sm">
              용어 정보를 불러오지 못했습니다.
            </p>
          ) : !entry ? (
            <p role="status" className="px-3 py-2 text-sm">
              용어를 불러오는 중…
            </p>
          ) : (
            <PanelGroup
              ref={definitionGroupRef}
              direction="vertical"
              className="min-h-0 flex-1"
              onLayout={([size]) => {
                definitionSize.current = size
                dictionaryDefinitionSizes.set(panelId, size)
              }}
            >
              <Panel defaultSize={definitionSize.current} minSize={20}>
                <article
                  key={entry.id}
                  className="h-full overflow-y-auto px-3 py-2"
                  style={paneStyle(definitionColors)}
                >
                  <h2 className="break-words text-[1.25em] font-bold">{entry.title}</h2>
                  {(entry.code || entry.pronunciation) && (
                    <p className="break-words text-[0.9em] opacity-80">
                      {[
                        entry.code && (testament === 'old' ? 'H' : 'G') + entry.code,
                        entry.pronunciation
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                  <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed">
                    {entry.definition ? (
                      <DictionaryCommentary
                        text={entry.definition}
                        references={entry.references}
                        activePosition={activeReference?.position}
                        onSelect={(citation) => setReference({ topicId: entry.id, citation })}
                      />
                    ) : (
                      '등록된 해설이 없습니다.'
                    )}
                  </p>
                </article>
              </Panel>

              <RowResizeHandle
                groupRef={definitionGroupRef}
                topMinSize={20}
                bottomMinSize={20}
                aria-label="해설과 참고 성경 높이 조정"
              />

              <Panel defaultSize={100 - definitionSize.current} minSize={20}>
                {activeReference ? (
                  <section
                    aria-label="해설 성구"
                    className="flex h-full flex-col"
                    style={paneStyle(occurrenceColors)}
                  >
                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 px-3 py-1">
                      <h3 className="text-sm font-semibold">{activeReference.reference}</h3>
                      <button
                        type="button"
                        className="text-sm underline"
                        onClick={() => setReference(null)}
                      >
                        용례 목록
                      </button>
                    </div>
                    <div className="min-h-0 overflow-y-auto" aria-live="polite">
                      {referenceQuery.isPending ? (
                        <p className="px-3 py-1 text-sm">성구를 불러오는 중…</p>
                      ) : referenceQuery.isError || !referenceQuery.data ? (
                        <p role="alert" className="px-3 py-1 text-sm">
                          성구를 불러오지 못했습니다.
                        </p>
                      ) : (
                        <>
                          {referenceQuery.data.partial && (
                            <p className="px-3 text-sm opacity-80">
                              확인 가능한 시작 절을 표시합니다.
                            </p>
                          )}
                          {referenceQuery.data.verses.map((verse) => (
                            <p key={verse.reference} className="break-words px-3 py-1">
                              <DictionaryVerseLink {...verse} goToVerse={goToVerse} />
                              {verse.text}
                            </p>
                          ))}
                        </>
                      )}
                    </div>
                  </section>
                ) : (
                  <section
                    aria-label="참고 성경"
                    className="flex h-full flex-col"
                    style={paneStyle(occurrenceColors)}
                  >
                    <h3 className="shrink-0 px-3 py-1 text-sm font-semibold">
                      참고 성경 {entry.occurrences.length.toLocaleString()}건
                    </h3>
                    {entry.occurrences.length === 0 ? (
                      <p className="px-3 py-1 text-sm">등록된 용례가 없습니다.</p>
                    ) : (
                      <Virtuoso
                        key={entry.id}
                        className="min-h-0 flex-1"
                        data={entry.occurrences}
                        computeItemKey={(_, occurrence) => occurrence.position}
                        itemContent={(_, occurrence) => (
                          <DictionaryOccurrence occurrence={occurrence} goToVerse={goToVerse} />
                        )}
                      />
                    )}
                  </section>
                )}
              </Panel>
            </PanelGroup>
          )}
        </div>
      </div>
    </section>
  )
}

function DictionaryCommentary({
  text,
  references,
  activePosition,
  onSelect
}: {
  text: string
  references: BibleDictionaryReference[]
  activePosition?: number
  onSelect: (reference: BibleDictionaryReference) => void
}): JSX.Element {
  const parts: ReactNode[] = []
  function appendText(start: number, end: number): void {
    const segment = text.slice(start, end)
    let offset = 0
    for (const match of segment.matchAll(/〔([^〕\n]+)〕/gu)) {
      const index = match.index ?? 0
      parts.push(
        segment.slice(offset, index),
        <bdi key={start + index} className="text-[1.15em] font-semibold text-accent-1">
          {match[1]}
        </bdi>
      )
      offset = index + match[0].length
    }
    parts.push(segment.slice(offset))
  }

  let cursor = 0
  for (const citation of references) {
    const { startOffset, endOffset, position } = citation
    const label = text.slice(startOffset, endOffset)
    const begin = startOffset + (label.match(/^[\s=]+/u)?.[0].length ?? 0)
    const end = endOffset - (label.match(/[\s=]+$/u)?.[0].length ?? 0)
    if (begin < cursor || end <= begin) continue
    appendText(cursor, begin)
    parts.push(
      <button
        key={`reference-${position}`}
        type="button"
        className="inline cursor-pointer text-inherit underline decoration-accent-1 underline-offset-2 hover:text-accent-1 aria-pressed:text-accent-1"
        aria-pressed={activePosition === position}
        onClick={() => onSelect(citation)}
      >
        {text.slice(begin, end)}
      </button>
    )
    cursor = end
  }
  appendText(cursor, text.length)
  return <>{parts}</>
}

export function DictionaryOccurrence({
  occurrence,
  goToVerse
}: {
  occurrence: BibleDictionaryOccurrence
  goToVerse: ReturnType<typeof useSearchBible>
}): JSX.Element {
  return (
    <div className="break-words px-3 py-1">
      <DictionaryVerseLink {...occurrence} goToVerse={goToVerse} />
      {occurrence.markedText
        .split(/(\[[^[\]]+\])/u)
        .map((part, index) => (index % 2 === 0 ? part : <mark key={index}>{part}</mark>))}
    </div>
  )
}

function DictionaryVerseLink({
  reference,
  book,
  chapter,
  verse,
  goToVerse
}: {
  reference: string
  book: number
  chapter: number
  verse: number
  goToVerse: ReturnType<typeof useSearchBible>
}): JSX.Element {
  // The reader combines Song of Songs 6:13–14.
  const readerVerse = book === 22 && chapter === 6 && verse === 14 ? 13 : verse
  return (
    <button
      type="button"
      onClick={() => goToVerse(book, chapter, readerVerse)}
      className="mr-2 font-semibold text-accent-1 underline-offset-2 hover:underline"
    >
      {reference}
    </button>
  )
}
