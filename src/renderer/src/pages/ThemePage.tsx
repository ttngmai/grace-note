import ThemeSearch from '@renderer/components/theme/ThemeSearch'
import ThemeViewer from '@renderer/components/theme/ThemeViewer'
import ColumnResizeHandle from '@renderer/components/common/ColumnResizeHandle'
import { useRef } from 'react'
import { Panel, PanelGroup, type ImperativePanelGroupHandle } from 'react-resizable-panels'

export default function ThemePage(): JSX.Element {
  const panelGroupRef = useRef<ImperativePanelGroupHandle>(null)

  return (
    <PanelGroup ref={panelGroupRef} direction="horizontal" className="h-full w-full">
      <Panel defaultSize={100 / 3} minSize={15} className="min-w-0">
        <ThemeSearch />
      </Panel>
      <ColumnResizeHandle groupRef={panelGroupRef} leftIndex={0} />
      <Panel defaultSize={200 / 3} minSize={15} className="min-w-0">
        <ThemeViewer />
      </Panel>
    </PanelGroup>
  )
}
