import * as Label from '@radix-ui/react-label'
import { hymnAtom, hymnPageViewModeAtom, scoreViewModeAtom } from '@renderer/store'
import { isResponsiveReading } from '@renderer/utils/hymnPlaylist'
import { useSetAtom, useAtomValue } from 'jotai'
import Button from '../common/Button2'
import { IconChevronLeft, IconChevronRight, IconSearch } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { Hymn } from '@shared/models'

export default function HymnNumberSearch(): JSX.Element {
  const hymn = useAtomValue(hymnAtom)
  const setHymn = useSetAtom(hymnAtom)
  const setHymnPageViewModeAtom = useSetAtom(hymnPageViewModeAtom)
  const setScoreViewMode = useSetAtom(scoreViewModeAtom)

  const [keyword, setKeyword] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string>('')

  const openHymn = (selectedHymn: Hymn): void => {
    setHymn(selectedHymn)
    setHymnPageViewModeAtom('score')
    if (isResponsiveReading(Number(selectedHymn.hymn_number))) {
      setScoreViewMode('textMode')
    }
    setErrorMessage('')
  }

  const searchHymn = async (hymnNumber: string): Promise<void> => {
    const trimmed = hymnNumber.trim()
    if (!/^\d+$/.test(trimmed) || Number(trimmed) < 1) {
      setErrorMessage('찬송가 번호를 입력해주세요.')
      return
    }

    const result = await window.context.findHymn(trimmed)
    if (!result || result.length === 0) {
      setErrorMessage('찾을 수 없는 찬송가 번호입니다.')
      return
    }

    openHymn(result[0])
  }

  const moveHymn = async (offset: number): Promise<void> => {
    if (hymn == null) return
    const nextNumber = Number(hymn.hymn_number) + offset
    if (nextNumber < 1) return

    const result = await window.context.findHymn(String(nextNumber))
    if (!result || result.length === 0) {
      setErrorMessage(offset > 0 ? '다음 찬송가가 없습니다.' : '이전 찬송가가 없습니다.')
      return
    }

    openHymn(result[0])
  }

  useEffect(() => {
    if (hymn?.hymn_number) {
      setKeyword(hymn.hymn_number)
      setErrorMessage('')
    }
  }, [hymn?.hymn_number])

  const currentNumber = hymn ? Number(hymn.hymn_number) : 0

  return (
    <div className="flex items-center shrink-0 w-fit gap-4pxr">
      <Button
        type="button"
        onClick={() => void moveHymn(-1)}
        size="icon"
        title="이전 장"
        disabled={currentNumber <= 1}
      >
        <IconChevronLeft size={18} />
      </Button>
      <input
        type="text"
        onChange={(event) => {
          setKeyword(event.target.value)
          setErrorMessage('')
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') void searchHymn(keyword)
        }}
        value={keyword}
        id="keyword"
        aria-invalid={errorMessage !== ''}
        title={errorMessage || '찬송가 번호'}
        className={`inline-flex justify-center items-center w-80pxr h-32pxr px-4pxr border-2 rounded-md text-center ${
          errorMessage ? 'border-red-500' : 'border-blue-500'
        }`}
      />
      <Label.Root className="font-bold" htmlFor="keyword">
        장
      </Label.Root>
      <Button
        type="button"
        onClick={() => void moveHymn(1)}
        size="icon"
        title="다음 장"
        disabled={hymn == null}
      >
        <IconChevronRight size={18} />
      </Button>
      <Button type="button" onClick={() => void searchHymn(keyword)} size="icon" title="번호 찾기">
        <IconSearch size={18} />
      </Button>
      {errorMessage && (
        <span className="text-xs text-red-600 whitespace-nowrap">{errorMessage}</span>
      )}
    </div>
  )
}
