import * as Popover from '@radix-ui/react-popover'
import Button from './Button2'
import PanelTextSizeSelector from './PanelTextSizeSelector'
import PanelTitleSizeSelector from './PanelTitleSizeSelector'

export default function PanelFontSizeControl(): JSX.Element {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button type="button" title="글자 크기" size="icon">
          <span className="flex flex-col items-center justify-center text-[10px] leading-none">
            <span>글자</span>
            <span>크기</span>
          </span>
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="start"
          sideOffset={8}
          className="flex flex-col gap-10pxr p-12pxr border border-gray-300 bg-white rounded-md shadow-sm"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            const target = event.target
            if (target instanceof Element && target.closest('[data-radix-select-content]')) {
              event.preventDefault()
            }
          }}
        >
          <div className="flex items-center justify-between gap-12pxr">
            <span className="text-[14px] whitespace-nowrap">제목 크기 (공통)</span>
            <PanelTitleSizeSelector />
          </div>
          <div className="flex items-center justify-between gap-12pxr">
            <span className="text-[14px] whitespace-nowrap">본문 크기 (공통)</span>
            <PanelTextSizeSelector />
          </div>
          <Popover.Arrow className="fill-gray-300" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
