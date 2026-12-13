import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { IconCrown, IconMenu2 } from '@tabler/icons-react'
import Button from './Button'
import { TwStyle } from 'twin.macro'
import { useAtom } from 'jotai'
import { useState } from 'react'
import ModalPortal from '@renderer/utils/ModalPortal'
import PanelFontSizeControl from './PanelFontSizeControl'
import PanelStylesModal from './PanelStylesModal'
import { panelGridAtom } from '@renderer/store'
import { mergePanels, unmergePanel } from '@renderer/utils/panelUtils'
import { PANEL_ROWS } from '@shared/constants'

type PanelSettingsDropdownProps = {
  panelId: string
  sx?: TwStyle
}

export default function PanelSettingsDropdown({
  panelId,
  sx
}: PanelSettingsDropdownProps): JSX.Element {
  const [panelGrid, setPanelGrid] = useAtom(panelGridAtom)
  const panel = panelGrid.panels.find((p) => p.id === panelId)
  const settings = panelGrid.settings[panelId]

  const [openStylesModal, setOpenStylesModal] = useState(false)
  const [openFontSizeModal, setOpenFontSizeModal] = useState(false)

  const toggleBasePanel = (id: string): void => {
    const newSettings = Object.fromEntries(
      Object.entries(panelGrid.settings).map(([key, setting]) => [
        key,
        { ...setting, isBase: key === id ? !setting.isBase : false }
      ])
    )
    setPanelGrid({ ...panelGrid, settings: newSettings })
  }

  const handleMerge = (id: string): void => {
    const basePanel = panelGrid.panels.find((p) => p.id === id)
    if (!basePanel) return

    const mergeTarget = panelGrid.panels.filter((p) => p.col === basePanel.col)
    if (mergeTarget.length < PANEL_ROWS) return

    const rows = mergeTarget.map((p) => p.row)
    const cols = mergeTarget.map((p) => p.col)
    const range = {
      startRow: Math.min(...rows),
      endRow: Math.max(...rows),
      startCol: Math.min(...cols),
      endCol: Math.max(...cols)
    }

    const merged = mergePanels(panelGrid.panels, basePanel.id, range)
    setPanelGrid({ ...panelGrid, panels: merged })
  }

  const handleUnmerge = (id: string): void => {
    const basePanel = panelGrid.panels.find((p) => p.id === id)
    if (!basePanel || basePanel.state !== 'master') return

    const unmerged = unmergePanel(panelGrid.panels, basePanel.id)
    setPanelGrid({ ...panelGrid, panels: unmerged })
  }

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button type="button" variant="ghost" size="icon" css={[sx]}>
            {settings.isBase ? <IconCrown size={14} /> : <IconMenu2 size={14} />}
          </Button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="start"
            sideOffset={0}
            className="w-max border border-gray-300 bg-white rounded-md shadow-sm"
          >
            <PanelSettingsMenuItem
              label={settings.isBase ? '기준 지정 해제' : '기준으로 지정'}
              onSelect={() => toggleBasePanel(panelId)}
            />
            <PanelSettingsMenuItem label="배경·글자 색" onSelect={() => setOpenStylesModal(true)} />
            <PanelSettingsMenuItem
              label="글자 크기 (공통)"
              onSelect={() => setOpenFontSizeModal(true)}
            />
            {panel?.state === 'normal' && (
              <PanelSettingsMenuItem label="합치기" onSelect={() => handleMerge(panelId)} />
            )}
            {panel?.state === 'master' && (
              <PanelSettingsMenuItem label="나누기" onSelect={() => handleUnmerge(panelId)} />
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      {openFontSizeModal && (
        <ModalPortal>
          <PanelFontSizeControl onClose={() => setOpenFontSizeModal(false)} />
        </ModalPortal>
      )}
      {openStylesModal && (
        <ModalPortal>
          <PanelStylesModal panelId={panelId} onClose={() => setOpenStylesModal(false)} />
        </ModalPortal>
      )}
    </>
  )
}

function PanelSettingsMenuItem({
  label,
  onSelect
}: {
  label: string
  onSelect: () => void
}): JSX.Element {
  return (
    <DropdownMenu.Item
      onSelect={onSelect}
      className="flex h-32pxr items-center px-8pxr py-4pxr text-[14px] whitespace-nowrap select-none cursor-pointer hover:font-bold hover:text-red-600 data-[highlighted]:font-bold data-[highlighted]:text-red-600"
    >
      <span
        data-label={label}
        className="grid before:invisible before:col-start-1 before:row-start-1 before:font-bold before:content-[attr(data-label)]"
      >
        <span className="col-start-1 row-start-1">{label}</span>
      </span>
    </DropdownMenu.Item>
  )
}
