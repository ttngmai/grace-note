import {
  hymnPageViewModeAtom,
  hymnViewerAtom,
  showHymnIndexAtom,
  showHymnPlaylistAtom
} from '@renderer/store'
import React from 'react'
import { HymnPageViewMode } from '@shared/types'
import { useAtomValue } from 'jotai'
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels'
import HymnScoreViewer from './HymnScoreViewer'
import HymnKeywordViewer from './HymnKeywordViewer'
import HymnListViewer from './HymnListViewer'
import HymnIndexViewer from './HymnIndexViewer'
import HymnPlaylistViewer from './HymnPlaylistViewer'

export default function HymnViewer(): JSX.Element {
  const showHymnIndex = useAtomValue(showHymnIndexAtom)
  const showPlaylist = useAtomValue(showHymnPlaylistAtom)
  const hymnPageViewMode = useAtomValue(hymnPageViewModeAtom)
  const settings = useAtomValue(hymnViewerAtom)

  const sideCount = Number(showHymnIndex) + Number(showPlaylist)
  const sideSize = sideCount === 2 ? 22 : 28
  const contentSize = sideCount === 0 ? 100 : 100 - sideSize * sideCount

  return (
    <PanelGroup
      direction="horizontal"
      className="h-full w-full"
      key={`${showHymnIndex}-${showPlaylist}`}
    >
      {showHymnIndex && (
        <>
          <Panel id="hymn-index" order={1} defaultSize={sideSize} minSize={16} className="min-w-0">
            <div
              className="h-full overflow-y-auto border-r border-gray-300"
              style={{ backgroundColor: settings['hymnIndex'].backgroundColor }}
            >
              <HymnIndexViewer />
            </div>
          </Panel>
          <PanelResizeHandle className="w-6pxr bg-gray-200 hover:bg-blue-400" />
        </>
      )}
      {showPlaylist && (
        <>
          <Panel
            id="hymn-playlist"
            order={2}
            defaultSize={sideSize}
            minSize={16}
            className="min-w-0"
          >
            <div className="h-full overflow-y-auto border-r border-gray-300">
              <HymnPlaylistViewer />
            </div>
          </Panel>
          <PanelResizeHandle className="w-6pxr bg-gray-200 hover:bg-blue-400" />
        </>
      )}
      <Panel id="hymn-content" order={3} defaultSize={contentSize} minSize={30} className="min-w-0">
        <div
          className="h-full min-w-0 overflow-hidden"
          style={{ backgroundColor: settings['hymn'].backgroundColor }}
        >
          <HymnViewerRenderer mode={hymnPageViewMode} />
        </div>
      </Panel>
    </PanelGroup>
  )
}

type HymnViewerRendererProps = {
  mode: HymnPageViewMode
}

export const HymnViewerRenderer: React.FC<HymnViewerRendererProps> = ({
  mode
}: HymnViewerRendererProps) => {
  switch (mode) {
    case 'list':
      return <HymnListViewer />
    case 'score':
      return <HymnScoreViewer />
    case 'search':
      return <HymnKeywordViewer />
    default:
      return
  }
}
