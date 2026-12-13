import tw, { css } from 'twin.macro'
import Modal from './Modal'
import PanelTextSizeSelector from './PanelTextSizeSelector'
import PanelTitleSizeSelector from './PanelTitleSizeSelector'

type PanelFontSizeControlProps = {
  onClose: () => void
}

export default function PanelFontSizeControl({ onClose }: PanelFontSizeControlProps): JSX.Element {
  return (
    <Modal title="글자 크기 (공통)" onClose={onClose} sx={tw`w-232pxr`}>
      <div
        css={[
          tw`flex flex-col gap-10pxr p-16pxr bg-white`,
          css`
            [role='combobox'] {
              ${tw`shrink-0 whitespace-nowrap`}
            }
          `
        ]}
      >
        <div className="flex items-center justify-between gap-12pxr">
          <span className="text-[14px] whitespace-nowrap">제목 크기 (공통)</span>
          <PanelTitleSizeSelector />
        </div>
        <div className="flex items-center justify-between gap-12pxr">
          <span className="text-[14px] whitespace-nowrap">본문 크기 (공통)</span>
          <PanelTextSizeSelector />
        </div>
      </div>
    </Modal>
  )
}
