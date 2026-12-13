import { hymnSearchStylesAtom } from '@renderer/store'
import ModalPortal from '@renderer/utils/ModalPortal'
import { IconPaint, IconPalette } from '@tabler/icons-react'
import { useAtom } from 'jotai'
import { useState } from 'react'
import ColorPickerModal from '../common/ColorPickerModal'
import Modal from '../common/Modal'

const PANELS = [
  { key: 'list', label: '좌측' },
  { key: 'lyrics', label: '우측' }
] as const

const COLORS = [
  { key: 'backgroundColor', label: '배경 색', icon: IconPaint },
  { key: 'textColor', label: '글자 색', icon: IconPalette }
] as const

type ColorSelection = { panel: (typeof PANELS)[number]; color: (typeof COLORS)[number] }

export default function HymnSearchStylesModal({ onClose }: { onClose: () => void }): JSX.Element {
  const [settings, setSettings] = useAtom(hymnSearchStylesAtom)
  const [selection, setSelection] = useState<ColorSelection | null>(null)

  return (
    <>
      <Modal title="배경·글자 색" onClose={onClose}>
        <div className="bg-white p-16pxr">
          <table className="w-240pxr">
            <thead>
              <tr>
                <th />
                {PANELS.map(({ key, label }) => (
                  <th key={key} scope="col" className="px-8pxr">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COLORS.map((color) => (
                <tr key={color.key}>
                  <th scope="row" className="py-8pxr">
                    <div className="flex items-center gap-8pxr">
                      <color.icon size={18} />
                      {color.label}
                    </div>
                  </th>
                  {PANELS.map((panel) => (
                    <td key={panel.key} className="py-8pxr text-center">
                      <button
                        type="button"
                        aria-label={panel.label + ' ' + color.label + ' 선택'}
                        onClick={() => setSelection({ panel, color })}
                        className="h-26pxr w-26pxr rounded-full bg-black p-2pxr"
                      >
                        <span
                          className="block h-full w-full rounded-full"
                          style={{ backgroundColor: settings[panel.key][color.key] }}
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
      {selection && (
        <ModalPortal>
          <ColorPickerModal
            title={selection.panel.label + ' ' + selection.color.label + ' 선택'}
            defaultColor={settings[selection.panel.key][selection.color.key]}
            onColorSelect={(color) => {
              const panel = selection.panel.key
              setSettings({
                ...settings,
                [panel]: { ...settings[panel], [selection.color.key]: color }
              })
              setSelection(null)
            }}
            onClose={() => setSelection(null)}
          />
        </ModalPortal>
      )}
    </>
  )
}
