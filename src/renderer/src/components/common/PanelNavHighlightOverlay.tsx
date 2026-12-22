import { panelNavHoverAtom } from '@renderer/store'
import { PanelLayout } from '@shared/types'
import { useAtomValue } from 'jotai'
import { RefObject, useLayoutEffect, useState } from 'react'
import { css } from 'twin.macro'

type HighlightRect = {
  id: string
  top: number
  left: number
  width: number
  height: number
}

type PanelNavHighlightOverlayProps = {
  containerRef: RefObject<HTMLDivElement>
  panels: PanelLayout[]
  dropTargetId?: string | null
}

export default function PanelNavHighlightOverlay({
  containerRef,
  panels,
  dropTargetId = null
}: PanelNavHighlightOverlayProps): JSX.Element | null {
  const panelNavHover = useAtomValue(panelNavHoverAtom)
  const [rects, setRects] = useState<HighlightRect[]>([])

  const navHighlightedIds =
    panelNavHover.panelId !== null
      ? [panelNavHover.panelId]
      : panelNavHover.columnIndex !== null
        ? panels
            .filter((panel) => panel.col === panelNavHover.columnIndex && panel.state !== 'hidden')
            .map((panel) => panel.id)
        : []

  const highlightedIds = Array.from(
    new Set(dropTargetId ? [...navHighlightedIds, dropTargetId] : navHighlightedIds)
  )

  const highlightedKey = highlightedIds.join(',')

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container || highlightedIds.length === 0) {
      setRects([])
      return
    }

    const updateRects = (): void => {
      const containerRect = container.getBoundingClientRect()
      setRects(
        highlightedIds.flatMap((id) => {
          const element = container.querySelector(`[data-panel-id="${CSS.escape(id)}"]`)
          if (!(element instanceof HTMLElement)) return []

          const rect = element.getBoundingClientRect()
          return [
            {
              id,
              top: rect.top - containerRect.top,
              left: rect.left - containerRect.left,
              width: rect.width,
              height: rect.height
            }
          ]
        })
      )
    }

    updateRects()

    const observer = new ResizeObserver(updateRects)
    observer.observe(container)
    highlightedIds.forEach((id) => {
      const element = container.querySelector(`[data-panel-id="${CSS.escape(id)}"]`)
      if (element) observer.observe(element)
    })

    window.addEventListener('resize', updateRects)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', updateRects)
    }
  }, [containerRef, highlightedKey, panels])

  if (rects.length === 0) return null

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-visible">
      {rects.map((rect) => (
        <div
          key={rect.id}
          css={css`
            position: absolute;
            top: ${rect.top}px;
            left: ${rect.left}px;
            width: ${rect.width}px;
            height: ${rect.height}px;
            border-radius: 0.25rem;
            box-shadow:
              0 0 10px 3px rgba(37, 99, 235, 0.42),
              0 0 28px 10px rgba(37, 99, 235, 0.26),
              0 0 48px 16px rgba(37, 99, 235, 0.14);
          `}
        />
      ))}
    </div>
  )
}
