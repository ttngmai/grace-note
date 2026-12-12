import type { RefObject } from 'react'
import { PanelResizeHandle, type ImperativePanelGroupHandle } from 'react-resizable-panels'

type ColumnResizeHandleProps = {
  groupRef: RefObject<ImperativePanelGroupHandle>
  leftIndex: number
  leftMinSize?: number
  rightMinSize?: number
}

export default function ColumnResizeHandle({
  groupRef,
  leftIndex,
  leftMinSize = 0,
  rightMinSize = 0
}: ColumnResizeHandleProps): JSX.Element {
  const equalize = (): void => {
    const group = groupRef.current
    if (!group) return

    const layout = group.getLayout()
    const left = layout[leftIndex]
    const right = layout[leftIndex + 1]
    if (left === undefined || right === undefined) return

    const total = left + right
    const nextLeft = Math.max(leftMinSize, Math.min(total - rightMinSize, total / 2))
    const nextLayout = [...layout]
    nextLayout[leftIndex] = nextLeft
    nextLayout[leftIndex + 1] = total - nextLeft
    group.setLayout(nextLayout)
  }

  return (
    <PanelResizeHandle
      className="w-3pxr bg-gray-200 hover:bg-blue-400 data-[resize-handle-active=pointer]:bg-blue-400"
      onDoubleClick={equalize}
      title="더블 클릭하여 양쪽 패널 너비 맞추기"
    />
  )
}
