import { useState, useEffect, useMemo, useRef } from 'react'
import { Virtuoso, VirtuosoHandle } from 'react-virtuoso'
import { Panel, PanelGroup, type ImperativePanelGroupHandle } from 'react-resizable-panels'
import { useAtom, useAtomValue } from 'jotai'
import { themeViewerAtom, themeTextSizeAtom, themeDictionaryRangeAtom } from '@renderer/store'
import { isLight } from '@renderer/utils/contrastColor'
import type { ThemeTopic, ThemeVerse, ThemeWord, ViewerSettings } from '@shared/types'
import type { SearchRange } from '@renderer/utils/bibleRange'
import { formatNumberWithComma } from '@renderer/utils/numberFormat'
import BibleTestamentButtons from '../bible/BibleTestamentButtons'
import ColumnResizeHandle from '../common/ColumnResizeHandle'
import RowResizeHandle from '../common/RowResizeHandle'
import tw from 'twin.macro'

const DEFAULT_COLORS: ViewerSettings = { backgroundColor: '#fff', textColor: '#000' }
let themeVersesSize = 30

function paneColors(
  settings: Record<string, ViewerSettings>,
  id: 'themeIndex' | 'theme' | 'themeVerses'
): ViewerSettings {
  return settings[id] ?? (id === 'themeVerses' ? settings.theme : undefined) ?? DEFAULT_COLORS
}

const api = window.context.themeDictionary
type Section = 'old' | 'new'

function topicPrefix(testament: Section): 'H' | 'G' {
  return testament === 'old' ? 'H' : 'G'
}

function rangeTestament(range: SearchRange): Section | null {
  if (range === 'OT') return 'old'
  if (range === 'NT') return 'new'
  return null
}

async function loadTopics(range: SearchRange): Promise<ThemeTopic[]> {
  const testament = rangeTestament(range)
  if (testament) {
    const rows = await api.list(testament)
    return rows.map((topic) => ({ ...topic, testament: topic.testament ?? testament }))
  }

  const [oldRows, newRows] = await Promise.all([api.list('old'), api.list('new')])
  return [
    ...oldRows.map((topic) => ({ ...topic, testament: topic.testament ?? ('old' as const) })),
    ...newRows.map((topic) => ({ ...topic, testament: topic.testament ?? ('new' as const) }))
  ].sort((a, b) => a.title.localeCompare(b.title, 'ko') || a.id - b.id)
}

function useRows<T>(load: () => Promise<T[]>) {
  const [rows, setRows] = useState<T[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    setRows(null)
    setFailed(false)
    load()
      .then((data) => {
        if (active) setRows(data)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [load])
  return {
    rows,
    message: failed
      ? '사전 데이터를 불러오지 못했습니다.'
      : rows === null
        ? '불러오는 중…'
        : rows.length === 0
          ? '결과가 없습니다.'
          : ''
  }
}

export default function ThemeDictionary(): JSX.Element {
  return (
    <div className="flex flex-col flex-1 min-h-0 h-full">
      <Topics />
    </div>
  )
}

function Topics(): JSX.Element {
  const [range, setRange] = useAtom(themeDictionaryRangeAtom)
  const load = useMemo(() => () => loadTopics(range), [range])
  const { rows, message } = useRows(load)
  const [search, setSearch] = useState('')
  const [id, select] = useState<number>()
  const listRef = useRef<VirtuosoHandle>(null)
  const panelGroupRef = useRef<ImperativePanelGroupHandle>(null)
  const settings = useAtomValue(themeViewerAtom)
  const indexColors = paneColors(settings, 'themeIndex')
  const themeColors = paneColors(settings, 'theme')
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (
      rows?.filter((t) =>
        [t.title, t.pronunciation, t.original, topicPrefix(t.testament) + (t.code || '')].some(
          (v) => v.toLowerCase().includes(q)
        )
      ) || []
    )
  }, [rows, search])
  const topic = filtered.find((t) => t.id === id) || filtered[0]
  useEffect(() => {
    if (id === undefined) return
    const index = filtered.findIndex((t) => t.id === id)
    if (index === -1) return
    listRef.current?.scrollToIndex({ index, align: 'start', behavior: 'auto' })
  }, [id, filtered])
  return (
    <PanelGroup ref={panelGroupRef} direction="horizontal" className="h-full w-full">
      <Panel defaultSize={100 / 3} minSize={15} className="min-w-0">
        <div
          className="flex flex-col h-full"
          css={[
            range === 'ALL' && tw`!bg-amber-100`,
            range === 'OT' && tw`!bg-green-100`,
            range === 'NT' && tw`!bg-rose-100`
          ]}
          style={{ backgroundColor: indexColors.backgroundColor, color: indexColors.textColor }}
        >
          <div className="flex items-center px-16pxr pt-8pxr">
            <BibleTestamentButtons
              value={range}
              onChange={(next) => {
                setRange(next)
                setSearch('')
                select(undefined)
              }}
            />
          </div>
          <input
            aria-label="주제 검색"
            placeholder="주제, 발음, 원어, 번호"
            className="inline-flex justify-center items-center h-32pxr p-4pxr mx-16pxr mt-4pxr mb-8pxr border-2 border-blue-500 rounded-md text-[14px] placeholder:text-[14px]"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              select(undefined)
            }}
          />
          {message && <div className="px-16pxr text-sm opacity-75">{message}</div>}
          <Virtuoso
            ref={listRef}
            key={range + search}
            style={{ flex: 1 }}
            data={filtered}
            itemContent={(_, t) => (
              <button
                css={[
                  tw`flex items-center justify-between w-full h-28pxr py-4pxr px-16pxr text-[14px] text-left text-inherit select-none cursor-pointer hover:font-bold hover:text-red-600`,
                  t === topic && tw`font-bold text-red-600`
                ]}
                onClick={() => select(t.id)}
              >
                {t.title}
                <small className="opacity-75">{t.code && topicPrefix(t.testament) + t.code}</small>
              </button>
            )}
          />
        </div>
      </Panel>
      <ColumnResizeHandle groupRef={panelGroupRef} leftIndex={0} />
      <Panel defaultSize={200 / 3} minSize={15} className="min-w-0">
        {topic ? (
          <Article key={topic.id} topic={topic} />
        ) : (
          <p
            className="h-full p-16pxr"
            style={{ backgroundColor: themeColors.backgroundColor, color: themeColors.textColor }}
          >
            {message || '검색 결과가 없습니다.'}
          </p>
        )}
      </Panel>
    </PanelGroup>
  )
}

function Article({ topic }: { topic: ThemeTopic }): JSX.Element {
  const section = topic.testament === 'new' ? 'new' : 'old'
  const size = useAtomValue(themeTextSizeAtom)
  const settings = useAtomValue(themeViewerAtom)
  const { backgroundColor, textColor } = paneColors(settings, 'theme')
  const verseColors = paneColors(settings, 'themeVerses')
  const light = isLight(backgroundColor)
  const load = useMemo(() => () => api.words(topic.id), [topic.id])
  const { rows, message } = useRows(load)
  const [target, setTarget] = useState({ code: '', label: '' })
  const panelGroupRef = useRef<ImperativePanelGroupHandle>(null)
  const code = target.code || rows?.[0]?.code
  return (
    <PanelGroup
      ref={panelGroupRef}
      direction="vertical"
      className="h-full min-w-0"
      onLayout={(sizes) => {
        if (sizes[1] > 0) themeVersesSize = sizes[1]
      }}
    >
      <Panel defaultSize={100 - themeVersesSize} minSize={20}>
        <div
          className="flex flex-col h-full min-w-0"
          style={{ fontSize: size, lineHeight: 1.75, backgroundColor, color: textColor }}
        >
          <div className="overflow-y-auto flex-1 p-16pxr select-text">
            <h2 className="font-bold text-[1.4em]">{topic.title}</h2>
            {message}
            {rows?.map((word: ThemeWord) => {
              const breakAt = word.definition.search(/\n/)
              const meaning = breakAt === -1 ? word.definition : word.definition.slice(0, breakAt)
              const rest =
                breakAt === -1 ? '' : word.definition.slice(breakAt + 1).replace(/^\n/, '')
              const renderText = (text: string): (string | JSX.Element)[] =>
                text.split(/([가-힣]{1,3} \d+:\d+(?:-\d+)?)/g).map((part, i) =>
                  i % 2 ? (
                    <button
                      className="text-red-500 hover:underline"
                      key={i}
                      onClick={() => setTarget({ code: word.code, label: part })}
                    >
                      {part}
                    </button>
                  ) : (
                    part
                  )
                )
              return (
                <section key={word.code} className="pb-16pxr mb-16pxr border-b">
                  <div className="flex flex-wrap items-center gap-8pxr">
                    {word.code !== topic.code && <strong className="text-red-500">동의어</strong>}
                    <span className={light ? 'text-blue-600' : 'text-blue-300'}>
                      {section === 'old' ? 'H' : 'G'}
                      {word.code}
                    </span>
                    <bdi
                      className="text-[1.6em]"
                      dir={section === 'old' ? 'rtl' : undefined}
                      style={{
                        fontFamily: section === 'old' ? 'Noto Serif Hebrew' : 'Noto Serif',
                        unicodeBidi: section === 'old' ? 'plaintext' : undefined
                      }}
                    >
                      {word.original}
                    </bdi>
                    <button
                      className="text-blue-500 underline"
                      onClick={() => setTarget({ code: word.code, label: '' })}
                    >
                      관련 성구
                    </button>
                  </div>
                  {word.pronunciation && (
                    <div className={light ? 'text-blue-600' : 'text-blue-300'}>
                      {word.pronunciation}
                    </div>
                  )}
                  {meaning && (
                    <div className={light ? 'text-red-600' : 'text-red-300'}>
                      {renderText(meaning)}
                    </div>
                  )}
                  {rest && (
                    <>
                      <br />
                      <div className="whitespace-pre-wrap break-words">{renderText(rest)}</div>
                    </>
                  )}
                </section>
              )
            })}
          </div>
        </div>
      </Panel>
      <RowResizeHandle
        groupRef={panelGroupRef}
        topMinSize={20}
        bottomMinSize={15}
        aria-label="주제 해설과 참고 성경 높이 조정"
      />
      <Panel defaultSize={themeVersesSize} minSize={15}>
        {code ? (
          <Verses
            key={code + target.label}
            section={topic.testament}
            code={code}
            label={target.label}
            reset={() => setTarget({ code, label: '' })}
          />
        ) : (
          <div className="h-full" style={{ backgroundColor: verseColors.backgroundColor }} />
        )}
      </Panel>
    </PanelGroup>
  )
}

function Verses({
  section,
  code,
  label,
  reset
}: {
  section: Section
  code: string
  label: string
  reset: () => void
}): JSX.Element {
  const load = useMemo(
    () => () => (label ? api.reference(label) : api.verses(section, code)),
    [label, section, code]
  )
  const { rows, message } = useRows(load)
  const size = useAtomValue(themeTextSizeAtom)
  const { backgroundColor, textColor } = paneColors(useAtomValue(themeViewerAtom), 'themeVerses')
  const light = isLight(backgroundColor)
  return (
    <div
      className="flex flex-col h-full min-h-0 select-text"
      style={{ fontSize: size, lineHeight: 1.75, backgroundColor, color: textColor }}
    >
      <div className="font-bold px-16pxr">
        {label ? (
          <span className={light ? 'text-red-600' : 'text-red-300'}>{label}</span>
        ) : (
          <>
            <span className={light ? 'text-blue-600' : 'text-blue-300'}>
              {(section === 'old' ? 'H' : 'G') + code}
            </span>
            {' · 참고 성경'}
            {rows && ` ${formatNumberWithComma(rows.length)}건`}
          </>
        )}
        {label && (
          <button className="ml-8pxr text-blue-500" onClick={reset}>
            목록으로
          </button>
        )}
      </div>
      {message ? (
        <div className="px-16pxr">{message}</div>
      ) : (
        <Virtuoso
          className="min-h-0 flex-1"
          data={rows || []}
          itemContent={(_, v: ThemeVerse) => (
            <p className="px-16pxr">
              <strong className={light ? 'text-red-600' : 'text-red-300'}>{v.reference} </strong>
              {[0, ...v.highlights].map((start, i) =>
                i % 2 ? (
                  <mark key={i}>{v.text.slice(start, v.highlights[i])}</mark>
                ) : (
                  v.text.slice(start, v.highlights[i])
                )
              )}
            </p>
          )}
        />
      )}
    </div>
  )
}
