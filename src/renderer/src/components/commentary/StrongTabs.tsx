import { lexicalCodeAtom, panelTextSizeAtom } from '@renderer/store'
import useSearchBible from '@renderer/hooks/useSearchBible'
import { parseBibleReference } from '@renderer/utils/parseBibleReference'
import { useQuery } from '@tanstack/react-query'
import { useAtomValue } from 'jotai'
import { useRef, useState } from 'react'
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react'
import {
  Panel,
  PanelGroup,
  type ImperativePanelGroupHandle,
  type ImperativePanelHandle
} from 'react-resizable-panels'
import type { StrongEntry } from '@shared/types'
import type { ResolvedPanelColors } from '@renderer/utils/panelUtils'
import CustomSelect from '../common/CustomSelect'
import RowResizeHandle from '../common/RowResizeHandle'
import { DictionaryOccurrence, paneStyle } from './BibleDictionaryPanel'
import CommentaryPanel from './CommentaryPanel'

const tabs = ['참고 성경', '동의어'] as const
type PanelView = {
  active: (typeof tabs)[number]
  collapsed: boolean
  topSize: number
  synonym?: { source: string; value: string }
}

// Moving between grid columns remounts the panel. Its ID stays the same.
const views = new Map<string, PanelView>()
function getView(panelId: string): PanelView {
  const existing = views.get(panelId)
  if (existing) return existing
  const view: PanelView = { active: '참고 성경', collapsed: false, topSize: 60 }
  views.set(panelId, view)
  return view
}

export default function StrongTabs({
  panelId,
  top,
  bottom
}: {
  panelId: string
  top: ResolvedPanelColors
  bottom: ResolvedPanelColors
}): JSX.Element {
  const view = getView(panelId)
  const [active, setActive] = useState(view.active)
  const [collapsed, setCollapsed] = useState(view.collapsed)
  const lower = useRef<ImperativePanelHandle>(null)
  const panelGroupRef = useRef<ImperativePanelGroupHandle>(null)
  const initialSize = useRef(view.collapsed ? 100 : view.topSize)
  const setHidden = (hidden: boolean): void => {
    view.collapsed = hidden
    setCollapsed(hidden)
  }
  const showLower = (): void => {
    if (lower.current?.isCollapsed()) lower.current.resize(100 - view.topSize)
  }
  const code = useAtomValue(lexicalCodeAtom)
  const fontSize = useAtomValue(panelTextSizeAtom)
  const toggleLabel = collapsed ? '하단 펼치기' : '하단 접기'
  return (
    <div className="flex flex-1 min-h-0 flex-col overflow-hidden">
      <PanelGroup
        ref={panelGroupRef}
        direction="vertical"
        className="min-h-0 flex-1"
        onLayout={([size]) => {
          if (size < 100) view.topSize = size
        }}
      >
        <Panel defaultSize={initialSize.current} minSize={20}>
          <div className="flex h-full min-h-0 flex-col" style={paneStyle(top)}>
            <CommentaryPanel
              version="성경관주"
              backgroundColor={top.backgroundColor}
              textColor={top.textColor}
            />
          </div>
        </Panel>
        <RowResizeHandle
          groupRef={panelGroupRef}
          topMinSize={20}
          bottomMinSize={20}
          aria-label="성경관주 높이 조절"
          disabled={collapsed}
          className={
            collapsed
              ? 'hidden'
              : 'h-3pxr bg-gray-200 hover:bg-blue-400 data-[resize-handle-active=pointer]:bg-blue-400'
          }
        />
        <Panel
          ref={lower}
          defaultSize={100 - initialSize.current}
          minSize={20}
          collapsible
          collapsedSize={0}
          onCollapse={() => setHidden(true)}
          onExpand={() => setHidden(false)}
        >
          <div
            role="tabpanel"
            aria-label={active}
            aria-hidden={collapsed}
            className="flex h-full min-h-0 flex-col"
            style={{ ...paneStyle(bottom), fontSize }}
          >
            {!code ? (
              <p className="p-3">스트롱코드를 선택하거나 검색하세요.</p>
            ) : (
              <StrongResults
                key={active + code}
                view={view}
                code={code}
                mode={active === '참고 성경' ? 'passages' : 'synonyms'}
              />
            )}
          </div>
        </Panel>
      </PanelGroup>
      <div className="flex items-center shrink-0 gap-1 px-2 py-1 border-t border-gray-300 bg-gray-200">
        <div
          role="tablist"
          aria-label="하단 내용"
          className="flex flex-1 min-w-0 gap-1 overflow-x-auto whitespace-nowrap"
        >
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={tab === active}
              onClick={() => {
                view.active = tab
                setActive(tab)
                showLower()
              }}
              className={
                'rounded-md border px-2 py-1 text-[13px] font-semibold ' +
                (active === tab
                  ? 'bg-gradient-to-r from-blue-500 via-blue-600 to-blue-700 text-white border-transparent shadow'
                  : 'bg-white border-gray-400 text-gray-900 hover:bg-blue-50')
              }
            >
              {tab}
            </button>
          ))}
        </div>
        <button
          type="button"
          title={toggleLabel}
          aria-label={toggleLabel}
          aria-expanded={!collapsed}
          className="shrink-0 rounded-md border border-gray-400 bg-white p-1 text-gray-900 hover:bg-blue-50"
          onClick={() => (collapsed ? showLower() : lower.current?.collapse())}
        >
          {collapsed ? <IconChevronUp size={18} /> : <IconChevronDown size={18} />}
        </button>
      </div>
    </div>
  )
}

function StrongResults({
  view,
  code,
  mode
}: {
  view: PanelView
  code: string
  mode: 'passages' | 'synonyms'
}): JSX.Element {
  const { data, isError } = useQuery({
    queryKey: ['strong', code, mode],
    queryFn: () => window.context.findStrongData(code, mode),
    retry: false,
    staleTime: Infinity
  })
  const goToVerse = useSearchBible()
  const [limit, setLimit] = useState(100)
  if (isError)
    return (
      <p role="alert" className="p-3">
        성구사전 DB를 불러오지 못했습니다.
      </p>
    )
  if (!data) return <p className="p-3">불러오는 중…</p>
  if (mode === 'synonyms')
    return data.entries.length ? (
      <Synonyms entries={data.entries} view={view} source={code} />
    ) : (
      <p className="p-3">{code} 동의어가 없습니다.</p>
    )
  if (!data.content) return <p className="p-3">{code} 관련 성구가 없습니다.</p>
  const lines = data.content.split(/\r?\n/).filter(Boolean)
  return (
    <div
      className="overflow-y-auto py-2 leading-relaxed"
      onScroll={({ currentTarget: el }) => {
        if (el.scrollHeight - el.scrollTop - el.clientHeight < 400 && limit < lines.length)
          setLimit((n) => n + 100)
      }}
    >
      {lines.slice(0, limit).map((line, i) => {
        const [reference, ...rest] = line.replace(/^#/, '').split('|')
        const location = parseBibleReference(reference)
        return location ? (
          <DictionaryOccurrence
            key={i}
            occurrence={{ ...location, position: i, reference, markedText: rest.join('|') }}
            goToVerse={goToVerse}
          />
        ) : (
          <div key={i} className="px-3 py-1">
            {reference} {rest.join('|')}
          </div>
        )
      })}
      {limit < lines.length && (
        <button
          type="button"
          className="text-accent-1 underline"
          onClick={() => setLimit(limit + 100)}
        >
          더 보기
        </button>
      )}
    </div>
  )
}

function Word({ entry, compact }: { entry: StrongEntry; compact?: boolean }): JSX.Element {
  const hebrew = entry.code.startsWith('H')
  return (
    <bdi
      dir={hebrew ? 'rtl' : 'ltr'}
      style={{ fontFamily: hebrew ? 'Noto Serif Hebrew' : 'Noto Serif' }}
      className={compact ? undefined : 'text-[1.35em]'}
    >
      {entry.word}
    </bdi>
  )
}

function Synonyms({
  entries,
  view,
  source
}: {
  entries: StrongEntry[]
  view: PanelView
  source: string
}): JSX.Element {
  const [value, setValue] = useState(() =>
    view.synonym?.source === source ? view.synonym.value : entries[0].code
  )
  const selected = entries.find((entry) => entry.code === value) ?? entries[0]
  const all = value === 'all'
  const goToVerse = useSearchBible()
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-current/20 px-3 py-1 text-sm">
        <span className="shrink-0 font-semibold">동의어 {entries.length}개</span>
        <CustomSelect
          value={all ? 'all' : selected.code}
          itemList={[
            { key: 'all', value: 'all', text: '전체보기' },
            ...entries.map((entry) => ({
              key: entry.code,
              value: entry.code,
              text: (
                <>
                  {entry.code} <Word entry={entry} compact />
                </>
              )
            }))
          ]}
          setValue={(next) => {
            view.synonym = { source, value: next }
            setValue(next)
          }}
        />
      </div>
      <div
        key={all ? 'all' : selected.code}
        className="flex-1 min-w-0 overflow-y-auto px-3 leading-relaxed"
      >
        {(all ? entries : [selected]).map((entry) => (
          <section className="py-3 break-words" key={entry.code}>
            <h3 className="font-bold mb-2">
              <span className="text-accent-1">
                <Word entry={entry} />
              </span>{' '}
              {entry.code} {entry.pronunciation}
            </h3>
            <p className="whitespace-pre-wrap">
              {entry.definition
                .split(
                  /([가-힣]{1,3}\s*\d+:\d+|[\p{Script=Greek}\p{Script=Hebrew}][\p{Script=Greek}\p{Script=Hebrew}\p{M}]*)/gu
                )
                .map((part, i) => {
                  if (i % 2 && /^[\p{Script=Greek}\p{Script=Hebrew}]/u.test(part)) {
                    const hebrew = /^\p{Script=Hebrew}/u.test(part)
                    return (
                      <bdi
                        key={i}
                        dir={hebrew ? 'rtl' : 'ltr'}
                        style={{ fontFamily: hebrew ? 'Noto Serif Hebrew' : 'Noto Serif' }}
                        className="text-[1.15em] font-semibold text-accent-1"
                      >
                        {part}
                      </bdi>
                    )
                  }
                  const ref = i % 2 ? parseBibleReference(part) : null
                  return ref ? (
                    <button
                      type="button"
                      className="underline decoration-accent-1 underline-offset-2 hover:text-accent-1"
                      key={i}
                      onClick={() => goToVerse(ref.book, ref.chapter, ref.verse)}
                    >
                      {part}
                    </button>
                  ) : (
                    part
                  )
                })}
            </p>
          </section>
        ))}
      </div>
    </div>
  )
}
