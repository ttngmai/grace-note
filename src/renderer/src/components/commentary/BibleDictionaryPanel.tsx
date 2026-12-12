import useSearchBible from '@renderer/hooks/useSearchBible'
import { panelTextSizeAtom } from '@renderer/store'
import { parseBibleReference } from '@renderer/utils/parseBibleReference'
import type {
  BibleDictionaryEntry,
  BibleDictionaryOccurrence,
  BibleDictionaryTestament,
  BibleDictionaryTopic
} from '@shared/types'
import { BIBLE_DICTIONARY_VERSION } from '@shared/constants'
import { skipToken, useQuery } from '@tanstack/react-query'
import { useAtomValue } from 'jotai'
import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels'
import { Virtuoso } from 'react-virtuoso'
import { css } from 'twin.macro'

const TESTAMENTS: Array<{ value: BibleDictionaryTestament; label: string }> = [
  { value: 'old', label: '구약' },
  { value: 'new', label: '신약' }
]

const panelLayout = css`
  container-type: inline-size;

  .dictionary-topics {
    width: clamp(9rem, 34%, 16rem);
  }

  .dictionary-list-toggle {
    display: none;
  }

  @container (max-width: 25rem) {
    .dictionary-list-toggle {
      display: inline-block;
    }

    .dictionary-topics {
      width: 100%;
      border-right: 0;
    }

    [data-show-list='false'] .dictionary-topics,
    [data-show-list='true'] .dictionary-entry {
      display: none;
    }
  }
`

type BibleDictionaryPanelProps = { backgroundColor: string; textColor: string }

export default function BibleDictionaryPanel({
  backgroundColor,
  textColor
}: BibleDictionaryPanelProps): JSX.Element {
  const panelTextSize = useAtomValue(panelTextSizeAtom)
  const goToVerse = useSearchBible()
  const definitionSize = useRef(60)
  const [testament, setTestament] = useState<BibleDictionaryTestament>('old')
  const [keyword, setKeyword] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [showList, setShowList] = useState(true)
  const deferredKeyword = useDeferredValue(keyword.trim().toLowerCase())
  const topicsQuery = useQuery({
    queryKey: ['bible-dictionary-topics', testament],
    queryFn: () => window.context.listBibleDictionaryTopics(testament),
    staleTime: Infinity,
    retry: false
  })
  const entryQuery = useQuery({
    queryKey: ['bible-dictionary-entry', selectedId],
    queryFn:
      selectedId === null
        ? skipToken
        : (): Promise<BibleDictionaryEntry | null> =>
            window.context.findBibleDictionaryEntry(selectedId),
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

  const entry = entryQuery.data

  function selectTestament(value: BibleDictionaryTestament): void {
    if (testament === value) return
    setTestament(value)
    setSelectedId(null)
    setShowList(true)
  }

  function selectTopic(topic: BibleDictionaryTopic): void {
    setSelectedId(topic.id)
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
        <div role="group" aria-label="성경 구분" className="flex gap-1">
          {TESTAMENTS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={testament === value}
              className="rounded px-2 py-1 text-sm aria-pressed:bg-blue-700 aria-pressed:text-white"
              onClick={() => selectTestament(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          type="search"
          aria-label="단어 또는 코드 검색"
          placeholder="단어 또는 코드 검색"
          className="min-w-0 flex-1 rounded border border-current/30 bg-transparent px-2 py-1 text-sm"
          value={keyword}
          onChange={(event) => {
            setKeyword(event.target.value)
            setShowList(true)
          }}
        />
        {selectedId !== null && (
          <button
            type="button"
            className="dictionary-list-toggle rounded border border-current/30 px-2 py-1 text-sm"
            aria-pressed={showList}
            onClick={() => setShowList(!showList)}
          >
            용어 목록
          </button>
        )}
      </div>

      <div className="flex min-h-0 flex-1" data-show-list={showList}>
        <div className="dictionary-topics shrink-0 border-r border-current/20">
          {topicsQuery.isError ? (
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
              key={testament + ':' + deferredKeyword}
              aria-label="용어 목록"
              data={topics}
              computeItemKey={(_, topic) => topic.id}
              itemContent={(_, topic) => (
                <button
                  type="button"
                  aria-pressed={selectedId === topic.id}
                  className="flex w-full items-baseline justify-between gap-2 px-2 py-1 text-left hover:bg-current/5 aria-pressed:bg-blue-700 aria-pressed:text-white"
                  onClick={() => selectTopic(topic)}
                >
                  <span className="min-w-0 break-words">{topic.title}</span>
                  {topic.code && <span className="shrink-0 text-xs opacity-80">{topic.code}</span>}
                </button>
              )}
            />
          )}
        </div>

        <div className="dictionary-entry flex min-h-0 min-w-0 flex-1 flex-col">
          {selectedId === null ? (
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
              direction="vertical"
              className="min-h-0 flex-1"
              onLayout={([size]) => {
                definitionSize.current = size
              }}
            >
              <Panel defaultSize={definitionSize.current} minSize={20}>
                <article className="h-full overflow-y-auto px-3 py-2">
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
                  {entry.synonyms.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[0.9em]">
                      <h3 className="font-semibold">동의어</h3>
                      <ul className="m-0 inline-flex list-none flex-wrap gap-x-2 gap-y-1 p-0">
                        {entry.synonyms.map(({ title, code }) => (
                          <li key={code}>
                            {title} <span className="text-xs opacity-75">{code}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed">
                    {entry.definition || '등록된 해설이 없습니다.'}
                  </p>
                </article>
              </Panel>

              <PanelResizeHandle
                aria-label="해설과 성경 용례 높이 조정"
                className="h-3pxr bg-gray-200 hover:bg-blue-400 data-[resize-handle-active=pointer]:bg-blue-400"
              />

              <Panel defaultSize={100 - definitionSize.current} minSize={20}>
                <section aria-label="성경 용례" className="flex h-full flex-col">
                  <h3 className="shrink-0 px-3 py-1 text-sm font-semibold">
                    성경 용례 {entry.occurrences.length.toLocaleString()}건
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
              </Panel>
            </PanelGroup>
          )}
        </div>
      </div>
    </section>
  )
}

function DictionaryOccurrence({
  occurrence,
  goToVerse
}: {
  occurrence: BibleDictionaryOccurrence
  goToVerse: ReturnType<typeof useSearchBible>
}): JSX.Element {
  const { reference, text, highlights } = occurrence
  // dic follows 개역한글 here. The app's shared numbering combines 아 6:13–14.
  const verse = parseBibleReference(reference === '아 6:14' ? '아 6:13' : reference)
  const parts: Array<string | JSX.Element> = []
  let cursor = 0
  for (let index = 0; index < highlights.length; index += 2) {
    const [start, end] = [highlights[index], highlights[index + 1]]
    parts.push(
      text.slice(cursor, start),
      <mark key={index} className="rounded-sm bg-amber-100 px-0.5 text-amber-950">
        {text.slice(start, end)}
      </mark>
    )
    cursor = end
  }
  parts.push(text.slice(cursor))

  return (
    <div className="break-words px-3 py-1">
      {verse ? (
        <button
          type="button"
          onClick={() => goToVerse(verse.book, verse.chapter, verse.verse)}
          className="mr-2 font-semibold underline underline-offset-2"
        >
          {reference}
        </button>
      ) : (
        <span className="mr-2 font-semibold">{reference}</span>
      )}
      {parts}
    </div>
  )
}
