import type { RefObject } from 'react'
import { PanelResizeHandle, type ImperativePanelGroupHandle } from 'react-resizable-panels'

type RowResizeHandleProps = {
  groupRef: RefObject<ImperativePanelGroupHandle>
  topIndex?: number
  topMinSize?: number
  bottomMinSize?: number
  disabled?: boolean
  'aria-label'?: string
  className?: string
}

export default function RowResizeHandle({
  groupRef,
  topIndex = 0,
  topMinSize = 0,
  bottomMinSize = 0,
  disabled,
  'aria-label': ariaLabel,
  className = 'h-3pxr bg-gray-200 hover:bg-blue-400 data-[resize-handle-active=pointer]:bg-blue-400'
}: RowResizeHandleProps): JSX.Element {
  const equalize = (): void => {
    const group = groupRef.current
    if (!group) return

    const layout = group.getLayout()
    const top = layout[topIndex]
    const bottom = layout[topIndex + 1]
    if (top === undefined || bottom === undefined) return

    const total = top + bottom
    const nextTop = Math.max(topMinSize, Math.min(total - bottomMinSize, total / 2))
    const nextLayout = [...layout]
    nextLayout[topIndex] = nextTop
    nextLayout[topIndex + 1] = total - nextTop
    group.setLayout(nextLayout)
  }

  return (
    <PanelResizeHandle
      aria-label={ariaLabel}
      disabled={disabled}
      className={className}
      onDoubleClick={equalize}
      title="더블 클릭하여 양쪽 패널 높이 맞추기"
    />
  )
}
