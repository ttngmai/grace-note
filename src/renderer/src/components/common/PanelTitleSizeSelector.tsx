import { useAtom } from 'jotai'
import { panelTitleSizeAtom } from '@renderer/store'
import CustomSelect from './CustomSelect'

export default function PanelTitleSizeSelector(): JSX.Element {
  const [panelTitleSize, setPanelTitleSize] = useAtom(panelTitleSizeAtom)

  return (
    <CustomSelect
      value={String(panelTitleSize)}
      itemList={Array.from({ length: 17 }, (_, idx) => idx + 4).map((el) => ({
        key: String(el),
        value: String(el),
        text: `${el} pt`
      }))}
      setValue={(value) => setPanelTitleSize(Number(value))}
    />
  )
}
