import {
  hymnAtom,
  hymnScoreZoomAtom,
  hymnTextSizeAtom,
  hymnViewerAtom,
  scoreViewModeAtom
} from '@renderer/store'
import { isLight } from '@renderer/utils/contrastColor'
import { isResponsiveReading } from '@renderer/utils/hymnPlaylist'
import { useAtom, useAtomValue } from 'jotai'
import { useEffect, useRef, useState, WheelEvent } from 'react'
import tw from 'twin.macro'
import ScoreViewModeToggleButton from './ScoreViewModeToggleButton'
import HymnTextSizeSelector from './HymnTextSizeSelector'

export default function HymnScoreViewer(): JSX.Element {
  const hymn = useAtomValue(hymnAtom)
  const scoreViewMode = useAtomValue(scoreViewModeAtom)
  const [scoreZoom, setScoreZoom] = useAtom(hymnScoreZoomAtom)
  const textSize = useAtomValue(hymnTextSizeAtom)
  const settings = useAtomValue(hymnViewerAtom)

  const [hymnSheetPath, setHymnSheetPath] = useState<string>()
  const scoreFrameRef = useRef<HTMLDivElement>(null)
  const [contentWidth, setContentWidth] = useState(0)

  useEffect(() => {
    if (hymn == null) return
    ;(async (): Promise<void> => {
      const hymnSheetPath = await window.context.getImageFilePath(`hymn/${hymn.hymn_number}.png`)
      setHymnSheetPath(hymnSheetPath || '')
    })()
  }, [hymn])

  useEffect(() => {
    const frame = scoreFrameRef.current
    if (frame == null) return

    const measure = (): void => {
      const style = getComputedStyle(frame)
      const horizontalPadding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
      setContentWidth(Math.max(0, frame.clientWidth - horizontalPadding))
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(frame)
    return () => observer.disconnect()
  }, [])

  const zoomPercent = Math.round(scoreZoom * 100)

  const changeZoom = (nextZoom: number): void => {
    const clamped = Math.min(2.5, Math.max(0.5, Math.round(nextZoom * 10) / 10))
    setScoreZoom(clamped)
  }

  const handleScoreWheel = (event: WheelEvent<HTMLDivElement>): void => {
    if (!event.ctrlKey) return
    event.preventDefault()
    changeZoom(scoreZoom + (event.deltaY < 0 ? 0.1 : -0.1))
  }

  const fitWidth = Math.min(800, contentWidth)
  const zoomedBeyondFit = scoreZoom !== 1 && fitWidth > 0

  return (
    <div className="flex flex-col w-full h-full min-w-0">
      <div className="flex items-center justify-between gap-8pxr px-16pxr pt-8pxr">
        <div className="flex items-center gap-8pxr min-w-0">
          {hymn != null && !isResponsiveReading(Number(hymn.hymn_number)) && (
            <ScoreViewModeToggleButton />
          )}
          {scoreViewMode === 'textMode' && <HymnTextSizeSelector />}
        </div>
        {scoreViewMode === 'imageMode' && (
          <div
            className="flex items-center gap-4pxr text-sm"
            style={{ color: settings['hymn'].textColor }}
          >
            <button
              type="button"
              className="px-6pxr"
              title="축소"
              onClick={() => changeZoom(scoreZoom - 0.1)}
            >
              −
            </button>
            <span className="w-48pxr text-center">{zoomPercent}%</span>
            <button
              type="button"
              className="px-6pxr"
              title="확대"
              onClick={() => changeZoom(scoreZoom + 0.1)}
            >
              +
            </button>
            <button
              type="button"
              className="px-6pxr"
              title="화면 너비에 맞추기"
              onClick={() => changeZoom(1)}
            >
              맞춤
            </button>
          </div>
        )}
      </div>
      <div
        ref={scoreFrameRef}
        className="flex-1 w-full min-w-0 min-h-0 overflow-auto p-16pxr"
        onWheel={handleScoreWheel}
      >
        {scoreViewMode === 'imageMode' && (
          <img
            src={hymnSheetPath}
            alt={hymn ? `${hymn.hymn_number}. ${hymn.title}` : '찬송가 악보'}
            style={
              zoomedBeyondFit
                ? { width: `${Math.round(fitWidth * scoreZoom)}px`, maxWidth: 'none' }
                : { width: '100%', maxWidth: 'min(800px, 100%)' }
            }
            className="block h-auto min-w-0 mx-auto object-contain"
          />
        )}
        {scoreViewMode === 'textMode' && hymn && (
          <div
            className={`w-fit mx-auto text-[${textSize}px]`}
            style={{ color: settings['hymn'].textColor }}
          >
            <p
              css={[
                tw`font-bold`,
                isLight(settings['hymn'].backgroundColor) ? tw`text-blue-600` : tw`text-white`
              ]}
            >{`${hymn.hymn_number}. ${hymn.title}`}</p>
            <br />
            <LyricsRenderer hymnNumber={Number(hymn.hymn_number)} lyrics={hymn.lyrics} />
          </div>
        )}
      </div>
    </div>
  )
}

type LyricsRendererProps = {
  lyrics: string
  hymnNumber: number
}

export const LyricsRenderer: React.FC<LyricsRendererProps> = ({
  hymnNumber,
  lyrics
}: LyricsRendererProps) => {
  if (!lyrics) return null

  if (hymnNumber >= 701) {
    return <div dangerouslySetInnerHTML={{ __html: lyrics }}></div>
  }

  const lines = lyrics.split('\n')

  return (
    <div>
      {lines.map((line, index) => {
        const trimmedLine = line.trim()

        if (trimmedLine === '') {
          return <br key={index} />
        }

        const isSectionHeader = /^(후렴|\d+절)/.test(trimmedLine)

        return <p key={index}>{isSectionHeader ? <b>{trimmedLine}</b> : trimmedLine}</p>
      })}
    </div>
  )
}
