import { useAtom } from 'jotai'
import Modal from './Modal'
import { IconPaint, IconPalette } from '@tabler/icons-react'
import { useState } from 'react'
import Button from './Button'
import ColorPickerModal from './ColorPickerModal'
import ModalPortal from '@renderer/utils/ModalPortal'
import tw, { css } from 'twin.macro'
import { panelGridAtom } from '@renderer/store'
import {
  DEFAULT_PANEL_ACCENT_COLORS,
  hasSplitPaneColors,
  resolvePaneColors,
  resolvePanelColors,
  supportsPanelAccentColors
} from '@renderer/utils/panelUtils'
import type { PanelColorSet, PanelSettings } from '@shared/types'

type PanelStylesModalProps = {
  panelId: string
  onClose: () => void
}

const PANEL_COLORS = [
  { key: 'backgroundColor', label: '배경 색', icon: IconPaint, defaultColor: '#ffffff' },
  { key: 'textColor', label: '글자 색', icon: IconPalette, defaultColor: '#000000' }
] as const

const ACCENT_COLORS = [
  {
    key: 'accent1Color',
    label: '강조색 1',
    icon: IconPalette,
    defaultColor: DEFAULT_PANEL_ACCENT_COLORS.accent1Color
  },
  {
    key: 'accent2Color',
    label: '강조색 2',
    icon: IconPalette,
    defaultColor: DEFAULT_PANEL_ACCENT_COLORS.accent2Color
  }
] as const

type PanelColorOption = (typeof PANEL_COLORS)[number] | (typeof ACCENT_COLORS)[number]
type ColorKey = PanelColorOption['key']
type DictionaryPane = 'panel' | 'definition' | 'occurrences'

const DICTIONARY_PANES: Array<{ id: Exclude<DictionaryPane, 'panel'>; label: string }> = [
  { id: 'definition', label: '상단' },
  { id: 'occurrences', label: '하단' }
]

function paneColors(setting: PanelSettings, pane: DictionaryPane): PanelColorSet | undefined {
  if (pane === 'definition') return setting.dictionaryDefinitionColors
  if (pane === 'occurrences') return setting.dictionaryOccurrenceColors
  return undefined
}

function colorValue(setting: PanelSettings, pane: DictionaryPane, key: ColorKey): string {
  if (pane === 'panel') return resolvePanelColors(setting)[key]
  return resolvePaneColors(setting, paneColors(setting, pane))[key]
}

export default function PanelStylesModal({
  panelId,
  onClose
}: PanelStylesModalProps): JSX.Element | null {
  const [panelGrid, setPanelGrid] = useAtom(panelGridAtom)
  const [selectedColor, setSelectedColor] = useState<{
    option: PanelColorOption
    pane: DictionaryPane
  } | null>(null)
  const setting = panelGrid.settings[panelId]
  if (!setting) return null

  const dictionary = hasSplitPaneColors(setting)
  const colors = supportsPanelAccentColors(setting.category)
    ? [...PANEL_COLORS, ...ACCENT_COLORS]
    : PANEL_COLORS

  const updateColor = (pane: DictionaryPane, key: ColorKey, color: string): void => {
    const nextSetting: PanelSettings = { ...setting }
    if (pane === 'panel') {
      nextSetting[key] = color
    } else if (pane === 'definition') {
      nextSetting[key] = color
      // Preserve the lower pane's inherited colors before changing the panel defaults.
      nextSetting.dictionaryOccurrenceColors = resolvePaneColors(
        setting,
        setting.dictionaryOccurrenceColors
      )
      nextSetting.dictionaryDefinitionColors = {
        ...setting.dictionaryDefinitionColors,
        [key]: color
      }
    } else {
      nextSetting.dictionaryOccurrenceColors = {
        ...setting.dictionaryOccurrenceColors,
        [key]: color
      }
    }

    setPanelGrid({
      ...panelGrid,
      settings: {
        ...panelGrid.settings,
        [panelId]: nextSetting
      }
    })
  }

  return (
    <>
      <Modal title="배경·글자 색" onClose={onClose}>
        <div className="flex flex-col justify-center items-center p-16pxr bg-white">
          <table css={[contentTableStyle, dictionary ? tw`w-280pxr` : tw`w-200pxr`]}>
            {dictionary && (
              <thead>
                <tr>
                  <th />
                  {DICTIONARY_PANES.map(({ id, label }) => (
                    <th key={id}>{label}</th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {colors.map((option) => {
                const { key, label, icon: Icon } = option
                const panes = dictionary ? DICTIONARY_PANES : [{ id: 'panel' as const, label: '' }]
                return (
                  <tr key={key}>
                    <th scope="row">
                      <div className="flex items-center gap-8pxr">
                        <Icon size={18} />
                        <span>{label}</span>
                      </div>
                    </th>
                    {panes.map((pane) => (
                      <td key={pane.id}>
                        <Button
                          type="button"
                          aria-label={dictionary ? `${pane.label} ${label} 선택` : `${label} 선택`}
                          onClick={() => setSelectedColor({ option, pane: pane.id })}
                          sx={tw`w-26pxr h-26pxr p-2pxr bg-black rounded-full`}
                        >
                          <div
                            className="w-full h-full rounded-full"
                            style={{ backgroundColor: colorValue(setting, pane.id, key) }}
                          />
                        </Button>
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Modal>

      {selectedColor && (
        <ModalPortal>
          <ColorPickerModal
            title={
              dictionary
                ? `${DICTIONARY_PANES.find((pane) => pane.id === selectedColor.pane)?.label} ${selectedColor.option.label} 선택`
                : selectedColor.option.label + ' 선택'
            }
            defaultColor={colorValue(setting, selectedColor.pane, selectedColor.option.key)}
            onColorSelect={(color: string) => {
              updateColor(selectedColor.pane, selectedColor.option.key, color)
              setSelectedColor(null)
            }}
            onClose={() => setSelectedColor(null)}
          />
        </ModalPortal>
      )}
    </>
  )
}

const contentTableStyle = css`
  th,
  td {
    ${tw`py-8pxr`}
  }
  thead th {
    ${tw`text-center font-bold`}
  }
  td {
    ${tw`text-center align-middle`}
  }
`
