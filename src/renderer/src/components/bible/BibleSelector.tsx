import { BIBLE_COUNT_INFO, BOOK_INFO } from '@shared/constants'
import { useEffect, useRef, useState } from 'react'
import { useAtomValue } from 'jotai'
import { bookAtom, chapterAtom, verseAtom } from '@renderer/store'
import useSearchBible from '@renderer/hooks/useSearchBible'
import {
  IconArrowLeft,
  IconArrowRight,
  IconCircleArrowLeft,
  IconCircleArrowRight
} from '@tabler/icons-react'
import * as Popover from '@radix-ui/react-popover'
import Button from '../common/Button2'
import tw, { TwStyle } from 'twin.macro'
import useBibleNav from '@renderer/hooks/useBibleNav'
import { matchBibleQuery, parseBibleReference } from '@renderer/utils/parseBibleReference'

type SelectedBible = {
  book: number | null
  chapter: number | null
  verse: number | null
}

export default function BibleSelector(): JSX.Element {
  const bookListRef = useRef<HTMLUListElement>(null)
  const chapterListRef = useRef<HTMLUListElement>(null)
  const verseListRef = useRef<HTMLUListElement>(null)
  const referenceInputRef = useRef<HTMLInputElement>(null)
  const scrollTargetRef = useRef<SelectedBible | null>(null)
  const scrollBookListRef = useRef(true)

  const book = useAtomValue(bookAtom)
  const chapter = useAtomValue(chapterAtom)
  const verse = useAtomValue(verseAtom)

  const [lastChapter, setLastChapter] = useState<number>(0)
  const [lastVerse, setLastVerse] = useState<number>(0)
  const [openBookSelector, setOpenBookSelector] = useState(false)
  const [selectedBible, setSelectedBible] = useState<SelectedBible>({ book, chapter, verse })
  const [referenceQuery, setReferenceQuery] = useState('')
  const [referenceInvalid, setReferenceInvalid] = useState(false)
  const [scrollKey, setScrollKey] = useState(0)

  const bookShortName = BOOK_INFO.find((el) => el.id === book)?.shortName

  const searchBible = useSearchBible()
  const { canGoBack, canGoForward, goBackAndSearch, goForwardAndSearch, pushAndSearch } =
    useBibleNav(searchBible)

  const scrollListsTo = (target: SelectedBible, scrollBook = true): void => {
    if (scrollBook && target.book && bookListRef.current) {
      bookListRef.current
        .querySelector<HTMLLIElement>(`li[data-book-id="${target.book}"]`)
        ?.scrollIntoView({ block: 'start' })
    }

    if (target.chapter && chapterListRef.current) {
      chapterListRef.current
        .querySelector<HTMLLIElement>(`li[data-chapter="${target.chapter}"]`)
        ?.scrollIntoView({ block: 'start' })
    }

    if (target.verse && verseListRef.current) {
      verseListRef.current
        .querySelector<HTMLLIElement>(`li[data-verse="${target.verse}"]`)
        ?.scrollIntoView({ block: 'start' })
    }
  }

  const scrollToBook = (targetBookId: number): void => {
    const container = bookListRef.current
    if (!container) return

    const target = container.querySelector<HTMLLIElement>(`li[data-book-id="${targetBookId}"]`)
    if (target) {
      target.scrollIntoView({ behavior: 'auto', block: 'start' })
    }
  }

  useEffect(() => {
    setLastChapter(
      BIBLE_COUNT_INFO.filter((el) => el.book === book)
        .map((el) => el.chapter)
        .sort((a, b) => b - a)[0] || 0
    )
  }, [book])

  useEffect(() => {
    if (!selectedBible.book || !selectedBible.chapter) {
      setLastVerse(0)
      return
    }

    setLastVerse(
      BIBLE_COUNT_INFO.filter(
        (el) => el.book === selectedBible.book && el.chapter === selectedBible.chapter
      )[0].lastVerse || 0
    )
  }, [selectedBible.book, selectedBible.chapter])

  useEffect(() => {
    if (!openBookSelector) {
      setReferenceQuery('')
      setReferenceInvalid(false)
      scrollTargetRef.current = null
      scrollBookListRef.current = true
      return
    }

    const current = { book, chapter, verse }
    setSelectedBible(current)

    const timer = window.setTimeout(() => {
      referenceInputRef.current?.focus()
      scrollListsTo(current)
    }, 0)

    return () => window.clearTimeout(timer)
  }, [openBookSelector])

  useEffect(() => {
    if (!openBookSelector || scrollKey === 0) return

    const target = scrollTargetRef.current
    if (!target) return

    const frame = window.requestAnimationFrame(() => {
      scrollListsTo(target, scrollBookListRef.current)
    })

    return () => window.cancelAnimationFrame(frame)
  }, [openBookSelector, scrollKey, lastVerse])

  const handleReferenceChange = (raw: string): void => {
    setReferenceQuery(raw)
    setReferenceInvalid(false)

    const matched = matchBibleQuery(raw)
    if (!matched) return

    const next = {
      book: matched.book,
      chapter: matched.chapter,
      verse: matched.verse
    }
    scrollTargetRef.current = next
    scrollBookListRef.current = true
    setSelectedBible(next)
    setScrollKey((key) => key + 1)
  }

  const handleReferenceKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.nativeEvent.isComposing || e.key === 'Process') return

    if (e.key === 'Escape') {
      if (!referenceQuery) return
      e.preventDefault()
      e.stopPropagation()
      setReferenceQuery('')
      setReferenceInvalid(false)
      return
    }

    if (e.key !== 'Enter') return

    e.preventDefault()
    const parsed = parseBibleReference(referenceQuery)
    if (!parsed) {
      setReferenceInvalid(true)
      return
    }

    void pushAndSearch(parsed)
    setOpenBookSelector(false)
  }

  const pickerItemBaseStyle = tw`mx-1pxr my-1pxr flex items-center h-28pxr px-4pxr rounded-md text-[14px] select-none cursor-pointer transition-colors duration-150 hover:font-bold hover:text-red-600 whitespace-nowrap`

  const pickerItemStyle = (old: boolean, selected: boolean): TwStyle[] => [
    pickerItemBaseStyle,
    old
      ? selected
        ? tw`bg-green-200 font-bold text-red-600`
        : tw`bg-green-100 text-green-900 hover:bg-green-200`
      : selected
        ? tw`bg-rose-200 font-bold text-red-600`
        : tw`bg-rose-100 text-rose-900 hover:bg-rose-200`
  ]

  const selectedBookIsOld = selectedBible.book != null && selectedBible.book <= 39

  return (
    <div className="flex items-center gap-6pxr">
      <div className="flex items-center gap-1pxr">
        <Button
          type="button"
          onClick={goBackAndSearch}
          size="icon"
          sx={tw`rounded-r-none w-20pxr`}
          disabled={!canGoBack}
        >
          <IconCircleArrowLeft size={16} />
        </Button>
        <Button
          type="button"
          onClick={goForwardAndSearch}
          size="icon"
          sx={tw`rounded-l-none w-20pxr`}
          disabled={!canGoForward}
        >
          <IconCircleArrowRight size={16} />
        </Button>
      </div>

      <Popover.Root open={openBookSelector} onOpenChange={setOpenBookSelector}>
        <Popover.Trigger>
          <div className="flex justify-center items-center gap-8pxr h-32pxr w-86pxr border-2 border-blue-500 rounded-md hover:bg-gray-100 font-bold text-blue-600">
            <span>{bookShortName}</span>
            <span>{`${chapter}:${verse}`}</span>
          </div>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            sideOffset={5}
            className="flex max-h-560pxr border border-gray-300 bg-white rounded-md shadow-sm overflow-hidden"
            style={{
              height: 'calc(var(--radix-popover-content-available-height) - 16px)'
            }}
            onOpenAutoFocus={(event) => {
              event.preventDefault()
              referenceInputRef.current?.focus()
            }}
          >
            <div className="flex flex-col h-full w-221pxr">
              <input
                ref={referenceInputRef}
                type="text"
                value={referenceQuery}
                aria-label="성경 구절 이동"
                title="성경 구절 이동. 예: 창 1:1, 출 2:5"
                placeholder="창 1:1"
                spellCheck={false}
                autoComplete="off"
                onChange={(e) => handleReferenceChange(e.target.value)}
                onKeyDown={handleReferenceKeyDown}
                className={`shrink-0 h-32pxr w-full px-8pxr border-b bg-white font-bold text-[14px] outline-none select-text ${
                  referenceInvalid
                    ? 'border-b-red-500 text-red-600'
                    : 'border-b-gray-300 text-blue-600'
                }`}
              />
              <div className="flex items-center shrink-0 h-32pxr border-b border-gray-100 text-[12px] font-medium text-gray-500">
                <div className="flex items-center gap-2pxr w-105pxr shrink-0 h-full px-4pxr">
                  <Button
                    type="button"
                    onClick={() => scrollToBook(1)}
                    color="green"
                    sx={tw`flex-1 h-22pxr px-4pxr`}
                  >
                    구약
                  </Button>
                  <Button
                    type="button"
                    onClick={() => scrollToBook(40)}
                    color="red"
                    sx={tw`flex-1 h-22pxr px-4pxr`}
                  >
                    신약
                  </Button>
                </div>
                <div className="flex w-59pxr shrink-0 h-full items-center justify-center border-x border-gray-100">
                  장
                </div>
                <div className="flex w-57pxr shrink-0 h-full items-center justify-center">절</div>
              </div>
              <div className="flex flex-1 min-h-0">
                <ul ref={bookListRef} className="w-105pxr shrink-0 h-full overflow-y-auto">
                  {BOOK_INFO.map((el) => (
                    <li
                      key={el.id}
                      data-book-id={el.id}
                      onClick={() => {
                        scrollTargetRef.current = { book: el.id, chapter: 1, verse: 1 }
                        scrollBookListRef.current = false
                        setSelectedBible({ book: el.id, chapter: 1, verse: null })
                        setScrollKey((key) => key + 1)
                      }}
                      css={pickerItemStyle(el.id <= 39, el.id === selectedBible.book)}
                    >
                      <span>{el.name}</span>
                    </li>
                  ))}
                </ul>
                <ul
                  ref={chapterListRef}
                  className="w-59pxr shrink-0 h-full overflow-y-auto border-x border-gray-100"
                >
                  {BIBLE_COUNT_INFO.filter((el) => el.book === selectedBible.book).map((el) => (
                    <li
                      key={el.chapter}
                      data-chapter={el.chapter}
                      onClick={() => {
                        scrollTargetRef.current = {
                          book: selectedBible.book,
                          chapter: el.chapter,
                          verse: 1
                        }
                        scrollBookListRef.current = false
                        setSelectedBible({ ...selectedBible, chapter: el.chapter, verse: null })
                        setScrollKey((key) => key + 1)
                      }}
                      css={pickerItemStyle(selectedBookIsOld, el.chapter === selectedBible.chapter)}
                    >
                      {`${el.chapter}${el.book !== 19 ? '장' : '편'}`}
                    </li>
                  ))}
                </ul>
                <ul ref={verseListRef} className="w-57pxr shrink-0 h-full overflow-y-auto">
                  {Array.from({ length: lastVerse }).map((_, index) => (
                    <li
                      key={index + 1}
                      data-verse={index + 1}
                      onClick={() => {
                        if (selectedBible.book && selectedBible.chapter) {
                          scrollTargetRef.current = null
                          setSelectedBible({ ...selectedBible, verse: index + 1 })
                          pushAndSearch({
                            book: selectedBible.book,
                            chapter: selectedBible.chapter,
                            verse: index + 1
                          })
                          setOpenBookSelector(false)
                        }
                      }}
                      css={pickerItemStyle(selectedBookIsOld, index + 1 === selectedBible.verse)}
                    >
                      {`${index + 1}절`}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <Popover.Arrow className="fill-gray-300" />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      <div className="flex items-center gap-1pxr">
        <Button
          type="button"
          onClick={() => pushAndSearch({ book: book, chapter: chapter - 1, verse: 1 })}
          size="icon"
          sx={tw`rounded-r-none w-20pxr`}
          disabled={chapter <= 1}
        >
          <IconArrowLeft size={16} />
        </Button>
        <Button
          type="button"
          onClick={() => pushAndSearch({ book: book, chapter: chapter + 1, verse: 1 })}
          size="icon"
          sx={tw`rounded-l-none w-20pxr`}
          disabled={chapter === lastChapter}
        >
          <IconArrowRight size={16} />
        </Button>
      </div>
    </div>
  )
}
