import { useAtom } from 'jotai'
import Modal from './Modal'
import { IconPaint, IconPalette } from '@tabler/icons-react'
import { useState } from 'react'
import Button from './Button'
import ColorPickerModal from './ColorPickerModal'
import ModalPortal from '@renderer/utils/ModalPortal'
import tw, { css } from 'twin.macro'
import { panelGridAtom } from '@renderer/store'
import { DEFAULT_PANEL_ACCENT_COLORS, supportsPanelAccentColors } from '@renderer/utils/panelUtils'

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

export default function PanelStylesModal({
  panelId,
  onClose
}: PanelStylesModalProps): JSX.Element | null {
  const [panelGrid, setPanelGrid] = useAtom(panelGridAtom)
  const [selectedColor, setSelectedColor] = useState<PanelColorOption | null>(null)
  const setting = panelGrid.settings[panelId]
  if (!setting) return null

  const colors = supportsPanelAccentColors(setting.category)
    ? [...PANEL_COLORS, ...ACCENT_COLORS]
    : PANEL_COLORS

  return (
    <>
      <Modal title="배경·글자 색" onClose={onClose}>
        <div className="flex flex-col justify-center items-center p-16pxr bg-white">
          <table css={[contentTableStyle, tw`w-200pxr`]}>
            <tbody>
              {colors.map((option) => {
                const { key, label, icon: Icon, defaultColor } = option
                return (
                  <tr key={key}>
                    <th scope="row">
                      <div className="flex items-center gap-8pxr">
                        <Icon size={18} />
                        <span>{label}</span>
                      </div>
                    </th>
                    <td>
                      <Button
                        type="button"
                        aria-label={label + ' 선택'}
                        onClick={() => setSelectedColor(option)}
                        sx={tw`w-26pxr h-26pxr p-2pxr bg-black rounded-full`}
                      >
                        <div
                          className="w-full h-full rounded-full"
                          style={{ backgroundColor: setting[key] ?? defaultColor }}
                        />
                      </Button>
                    </td>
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
            title={selectedColor.label + ' 선택'}
            defaultColor={setting[selectedColor.key] ?? selectedColor.defaultColor}
            onColorSelect={(color: string) => {
              setPanelGrid({
                ...panelGrid,
                settings: {
                  ...panelGrid.settings,
                  [panelId]: { ...setting, [selectedColor.key]: color }
                }
              })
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
  td {
    ${tw`flex justify-center items-center`}
  }
`
