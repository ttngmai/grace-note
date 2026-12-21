import ThemeDictionary from '@renderer/components/theme/ThemeDictionary'
import ThemeSearch from '@renderer/components/theme/ThemeSearch'
import ThemeViewer from '@renderer/components/theme/ThemeViewer'
import ThemeTextSizeSelector from '@renderer/components/theme/ThemeTextSizeSelector'
import ThemeViewerStylesModal from '@renderer/components/theme/ThemeViewerStylesModal'
import ColumnResizeHandle from '@renderer/components/common/ColumnResizeHandle'
import Button from '@renderer/components/common/Button2'
import ModalPortal from '@renderer/utils/ModalPortal'
import { IconSettings } from '@tabler/icons-react'
import { useRef, useState } from 'react'
import { Panel, PanelGroup, type ImperativePanelGroupHandle } from 'react-resizable-panels'

export default function ThemePage(): JSX.Element {
  const panelGroupRef = useRef<ImperativePanelGroupHandle>(null)

  const [dictionary, setDictionary] = useState(true)
  const [openStylesModal, setOpenStylesModal] = useState<boolean>(false)
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center border-b shrink-0">
        {['주제', '주제별'].map((label, i) => (
          <button
            key={label}
            aria-pressed={dictionary === (i === 0)}
            onClick={() => setDictionary(i === 0)}
            className={
              'px-16pxr py-8pxr border-b-2 ' +
              (dictionary === (i === 0)
                ? 'border-blue-500 text-blue-500 font-bold'
                : 'border-transparent')
            }
          >
            {label}
          </button>
        ))}
        <div className="flex items-center shrink-0 gap-8pxr ml-auto px-8pxr">
          <ThemeTextSizeSelector />
          <Button type="button" onClick={() => setOpenStylesModal(true)} size="icon">
            <IconSettings size={18} />
          </Button>
        </div>
      </div>
      <div className="flex-1 min-h-0" hidden={dictionary}>
        <PanelGroup ref={panelGroupRef} direction="horizontal" className="h-full w-full">
          <Panel defaultSize={100 / 3} minSize={15} className="min-w-0">
            <ThemeSearch />
          </Panel>
          <ColumnResizeHandle groupRef={panelGroupRef} leftIndex={0} />
          <Panel defaultSize={200 / 3} minSize={15} className="min-w-0">
            <ThemeViewer />
          </Panel>
        </PanelGroup>
      </div>
      {dictionary && <ThemeDictionary />}

      {openStylesModal && (
        <ModalPortal>
          <ThemeViewerStylesModal
            dictionary={dictionary}
            onClose={() => setOpenStylesModal(false)}
          />
        </ModalPortal>
      )}
    </div>
  )
}
