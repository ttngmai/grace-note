import tw from 'twin.macro'
import Button from '../common/Button'
import type { SearchRange } from '@renderer/utils/bibleRange'

type BibleTestamentButtonsProps = {
  value: SearchRange | null
  onChange: (range: SearchRange) => void
}

export default function BibleTestamentButtons({
  value,
  onChange
}: BibleTestamentButtonsProps): JSX.Element {
  return (
    <div className="flex">
      <Button
        type="button"
        onClick={() => onChange('ALL')}
        variant="outline"
        sx={
          value === 'ALL'
            ? tw`w-40pxr rounded-r-none border-2 border-r-0 border-blue-500 bg-amber-100 hover:bg-amber-200 font-bold text-blue-600`
            : tw`w-40pxr rounded-r-none border-2 border-r-0 border-blue-500 bg-amber-100 hover:bg-amber-200`
        }
      >
        전체
      </Button>
      <Button
        type="button"
        onClick={() => onChange('OT')}
        variant="outline"
        sx={
          value === 'OT'
            ? tw`w-40pxr rounded-none border-2 border-blue-500 bg-green-200 hover:bg-green-200 font-bold text-blue-600`
            : tw`w-40pxr rounded-none border-2 border-blue-500 bg-green-100 hover:bg-green-200`
        }
      >
        구약
      </Button>
      <Button
        type="button"
        onClick={() => onChange('NT')}
        variant="outline"
        sx={
          value === 'NT'
            ? tw`w-40pxr rounded-l-none border-2 border-l-0 border-blue-500 bg-rose-200 hover:bg-rose-200 font-bold text-blue-600`
            : tw`w-40pxr rounded-l-none border-2 border-l-0 border-blue-500 bg-rose-100 hover:bg-rose-200`
        }
      >
        신약
      </Button>
    </div>
  )
}
