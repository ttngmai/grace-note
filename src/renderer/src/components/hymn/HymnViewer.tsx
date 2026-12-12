import {
  hymnPageViewModeAtom,
  hymnViewerAtom,
  showHymnIndexAtom,
  showHymnPlaylistAtom
} from '@renderer/store'
import React, { useRef } from 'react'
import { HymnPageViewMode } from '@shared/types'
import { useAtomValue } from 'jotai'
import { Panel, PanelGroup, type ImperativePanelGroupHandle } from 'react-resizable-panels'
import ColumnResizeHandle from '../common/ColumnResizeHandle'
import HymnScoreViewer from './HymnScoreViewer'
import HymnKeywordViewer from './HymnKeywordViewer'
import HymnListViewer from './HymnListViewer'
import HymnIndexViewer from './HymnIndexViewer'
import HymnPlaylistViewer from './HymnPlaylistViewer'

const SIDE_MIN_SIZE = 16
const CONTENT_MIN_SIZE = 30

export default function HymnViewer(): JSX.Element {
  const panelGroupRef = useRef<ImperativePanelGroupHandle>(null)
  const showHymnIndex = useAtomValue(showHymnIndexAtom)
  const showPlaylist = useAtomValue(showHymnPlaylistAtom)
  const hymnPageViewMode = useAtomValue(hymnPageViewModeAtom)
  const settings = useAtomValue(hymnViewerAtom)

  const panelSize = 100 / (1 + Number(showHymnIndex) + Number(showPlaylist))

  return (
    <PanelGroup
      ref={panelGroupRef}
      direction="horizontal"
      className="h-full w-full"
      key={`${showHymnIndex}-${showPlaylist}`}
    >
      {showHymnIndex && (
        <>
          <Panel
            id="hymn-index"
            order={1}
            defaultSize={panelSize}
            minSize={SIDE_MIN_SIZE}
            className="min-w-0"
          >
            <div
              className="h-full overflow-y-auto border-r border-gray-300"
              style={{ backgroundColor: settings['hymnIndex'].backgroundColor }}
            >
              <HymnIndexViewer />
            </div>
          </Panel>
          <ColumnResizeHandle
            groupRef={panelGroupRef}
            leftIndex={0}
            leftMinSize={SIDE_MIN_SIZE}
            rightMinSize={showPlaylist ? SIDE_MIN_SIZE : CONTENT_MIN_SIZE}
          />
        </>
      )}
      {showPlaylist && (
        <>
          <Panel
            id="hymn-playlist"
            order={2}
            defaultSize={panelSize}
            minSize={SIDE_MIN_SIZE}
            className="min-w-0"
          >
            <div className="h-full overflow-y-auto border-r border-gray-300">
              <HymnPlaylistViewer />
            </div>
          </Panel>
          <ColumnResizeHandle
            groupRef={panelGroupRef}
            leftIndex={Number(showHymnIndex)}
            leftMinSize={SIDE_MIN_SIZE}
            rightMinSize={CONTENT_MIN_SIZE}
          />
        </>
      )}
      <Panel
        id="hymn-content"
        order={3}
        defaultSize={panelSize}
        minSize={CONTENT_MIN_SIZE}
        className="min-w-0"
      >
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
