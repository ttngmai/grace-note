import { panelTextSizeAtom, lexicalCodeAtom } from '@renderer/store'
import {
  LEXICON_EXPLANATION_SOURCES,
  LEXICON_EXPLANATION_VERSION,
  isLexiconExplanationVersion
} from '@shared/constants'
import { Lexicon } from '@shared/models'
import { useAtomValue } from 'jotai'
import { useEffect, useId, useRef, useState } from 'react'
import tw, { css } from 'twin.macro'

const hasLexiconContent = (entry?: Lexicon): entry is Lexicon => {
  if (!entry) return false

  const definition =
    entry.definition
      ?.replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .trim() ?? ''
  return definition.length > 0
}

const tabLabel = (source: string): string => source.replace(LEXICON_EXPLANATION_VERSION, '')

type LexiconPanelProps = {
  version: string
  backgroundColor: string
  textColor: string
}

export default function LexiconPanel({
  version,
  backgroundColor,
  textColor
}: LexiconPanelProps): JSX.Element {
  const panelTextSize = useAtomValue(panelTextSizeAtom)
  const lexicalCode = useAtomValue(lexicalCodeAtom)
  const tabIdPrefix = useId()
  const scrollRef = useRef<HTMLDivElement>(null)

  const showTabs = isLexiconExplanationVersion(version)
  const [slots, setSlots] = useState<Array<Lexicon | undefined>>([])
  const [activeIndex, setActiveIndex] = useState(0)

  const renderEntry = (entry: Lexicon): JSX.Element => {
    const isHebrew = entry.code?.[0] === 'H'

    return (
      <div className={`px-16pxr text-[${panelTextSize}px]`} style={{ color: textColor }}>
        <span className="inline-flex items-center text-blue-600 whitespace-pre">{entry.code} </span>
        <span
          dir={isHebrew ? 'rtl' : undefined}
          style={{
            fontFamily: isHebrew ? 'Noto Serif Hebrew' : 'Noto Serif',
            unicodeBidi: isHebrew ? 'plaintext' : undefined
          }}
          className="text-[1.75em]"
        >
          {entry.word}
        </span>
        <div>
          <span dangerouslySetInnerHTML={{ __html: entry.definition }}></span>
        </div>
      </div>
    )
  }

  useEffect(() => {
    let cancelled = false

    const fetchLexicon = async (): Promise<void> => {
      const sources = showTabs ? [...LEXICON_EXPLANATION_SOURCES] : [version]
      const results = await Promise.all(
        sources.map((source) => window.context.findLexicon(source, lexicalCode))
      )

      if (cancelled) return

      const nextSlots = results.map((rows) => {
        const entry = rows[0]
        return hasLexiconContent(entry) ? entry : undefined
      })
      setSlots(nextSlots)
      setActiveIndex((current) => {
        if (nextSlots[current]) return current
        const firstAvailable = nextSlots.findIndex((entry) => entry != null)
        return firstAvailable >= 0 ? firstAvailable : 0
      })
    }

    if (lexicalCode) {
      fetchLexicon()
    } else {
      setSlots([])
      setActiveIndex(0)
    }

    return () => {
      cancelled = true
    }
  }, [version, lexicalCode, showTabs])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [activeIndex, lexicalCode])

  const activeEntry = slots[activeIndex]

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden" style={{ backgroundColor }}>
      {showTabs && (
        <div
          role="tablist"
          aria-label="원어설명"
          className="flex shrink-0 gap-4pxr px-8pxr py-6pxr border-b border-gray-300 bg-gray-200"
        >
          {LEXICON_EXPLANATION_SOURCES.map((source, index) => {
            const available = slots[index] != null
            const selected = available && activeIndex === index
            const label = tabLabel(source)

            return (
              <button
                key={source}
                type="button"
                role="tab"
                id={`${tabIdPrefix}-tab-${index}`}
                aria-controls={`${tabIdPrefix}-panel-${index}`}
                aria-selected={selected}
                disabled={!available}
                title={available ? `원어설명${label}` : `원어설명${label} 없음`}
                onClick={() => setActiveIndex(index)}
                css={[
                  tw`min-w-28pxr h-24pxr px-8pxr rounded-md border text-[13px] font-bold`,
                  selected &&
                    tw`bg-gradient-to-r from-blue-500 via-blue-600 to-blue-700 border-transparent text-white shadow-[0_2px_4px_-1px] shadow-blue-500/30 hover:from-blue-600 hover:via-blue-700 hover:to-blue-800 hover:shadow-blue-500/40`,
                  available &&
                    !selected &&
                    tw`bg-white border-solid border-gray-400 text-gray-900 hover:border-blue-500 hover:bg-blue-50`,
                  !available &&
                    tw`border-solid border-gray-400 text-gray-500 cursor-not-allowed disabled:opacity-100 disabled:text-gray-500`,
                  !available &&
                    css`
                      background-image: repeating-linear-gradient(
                        45deg,
                        #e5e7eb,
                        #e5e7eb 5px,
                        #d1d5db 0,
                        #d1d5db 10px
                      );
                    `
                ]}
              >
                {label}
              </button>
            )
          })}
        </div>
      )}
      <div
        ref={scrollRef}
        role={showTabs ? 'tabpanel' : undefined}
        id={showTabs ? `${tabIdPrefix}-panel-${activeIndex}` : undefined}
        aria-labelledby={showTabs ? `${tabIdPrefix}-tab-${activeIndex}` : undefined}
        className="flex-1 min-h-0 overflow-y-auto"
      >
        {activeEntry && renderEntry(activeEntry)}
        <div className="h-screen" />
      </div>
    </div>
  )
}
