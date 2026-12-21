import { themeViewerAtom } from '@renderer/store'
import { useAtom } from 'jotai'
import { useState } from 'react'
import tw, { css } from 'twin.macro'
import Modal from '../common/Modal'
import { IconPaint, IconPalette } from '@tabler/icons-react'
import ModalPortal from '@renderer/utils/ModalPortal'
import ColorPickerModal from '../common/ColorPickerModal'
import type { ViewerSettings } from '@shared/types'

type ThemeViewerStylesModalProps = {
  dictionary: boolean
  onClose: () => void
}

const DEFAULT_COLORS: ViewerSettings = { backgroundColor: '#ffffff', textColor: '#000000' }

const COLOR_ROWS = [
  { key: 'backgroundColor', label: '배경 색', icon: IconPaint },
  { key: 'textColor', label: '글자 색', icon: IconPalette }
] as const

type ColorKey = (typeof COLOR_ROWS)[number]['key']

function paneColumns(dictionary: boolean): Array<{ id: string; label: string }> {
  if (dictionary) {
    return [
      { id: 'themeIndex', label: '좌측' },
      { id: 'theme', label: '우측 상단' },
      { id: 'themeVerses', label: '우측 하단' }
    ]
  }
  return [
    { id: 'themeIndex', label: '좌측' },
    { id: 'theme', label: '우측' }
  ]
}

function paneColors(settings: Record<string, ViewerSettings>, id: string): ViewerSettings {
  return settings[id] ?? (id === 'themeVerses' ? settings.theme : undefined) ?? DEFAULT_COLORS
}

export default function ThemeViewerStylesModal({
  dictionary,
  onClose
}: ThemeViewerStylesModalProps): JSX.Element {
  const [settings, setSettings] = useAtom(themeViewerAtom)
  const [selectedColor, setSelectedColor] = useState<{
    paneId: string
    paneLabel: string
    key: ColorKey
    label: string
  } | null>(null)

  const columns = paneColumns(dictionary)

  const setColor = (id: string, key: ColorKey, color: string): void => {
    const current = paneColors(settings, id)
    setSettings({
      ...settings,
      [id]: {
        ...current,
        [key]: color
      }
    })
  }

  return (
    <>
      <Modal title="배경·글자 색" onClose={onClose}>
        <div className="flex flex-col justify-center items-center p-16pxr bg-white">
          <table
            css={[contentTableStyle, tw`table-fixed`, dictionary ? tw`w-400pxr` : tw`w-280pxr`]}
          >
            <colgroup>
              <col css={tw`w-96pxr`} />
              {columns.map(({ id }) => (
                <col key={id} />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th />
                {columns.map(({ id, label }) => (
                  <th key={id}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COLOR_ROWS.map(({ key, label, icon: Icon }) => (
                <tr key={key}>
                  <th>
                    <div className="flex items-center gap-8pxr">
                      <Icon size={18} />
                      <span>{label}</span>
                    </div>
                  </th>
                  {columns.map((pane) => (
                    <td key={pane.id}>
                      <button
                        type="button"
                        aria-label={`${pane.label} ${label} 선택`}
                        onClick={() =>
                          setSelectedColor({
                            paneId: pane.id,
                            paneLabel: pane.label,
                            key,
                            label
                          })
                        }
                        className="w-26pxr h-26pxr p-2pxr bg-black rounded-full"
                      >
                        <div
                          className="w-full h-full rounded-full"
                          style={{
                            backgroundColor: paneColors(settings, pane.id)[key]
                          }}
                        />
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal>

      {selectedColor && (
        <ModalPortal>
          <ColorPickerModal
            title={`${selectedColor.paneLabel} ${selectedColor.label} 선택`}
            defaultColor={paneColors(settings, selectedColor.paneId)[selectedColor.key]}
            onColorSelect={(color: string) => {
              setColor(selectedColor.paneId, selectedColor.key, color)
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
    ${tw`text-center font-bold whitespace-nowrap`}
  }
  td {
    ${tw`text-center align-middle`}
  }
`
