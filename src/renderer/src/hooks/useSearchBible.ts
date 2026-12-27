import { bookAtom, chapterAtom, hasAutoScrolledBasePanelAtom, verseAtom } from '@renderer/store'
import { bibleNavHistoryAtom } from '@renderer/store/bibleNavHistory'
import { useSetAtom } from 'jotai'
import { useCallback } from 'react'

type SearchBible = (
  book: number,
  chapter: number,
  verse: number,
  options?: { recordHistory?: boolean }
) => void

export default function useSearchBible(): SearchBible {
  const updateHistory = useSetAtom(bibleNavHistoryAtom)
  const setHasAutoScrolledBasePanel = useSetAtom(hasAutoScrolledBasePanelAtom)
  const setBook = useSetAtom(bookAtom)
  const setChapter = useSetAtom(chapterAtom)
  const setVerse = useSetAtom(verseAtom)

  return useCallback<SearchBible>(
    (book, chapter, verse, { recordHistory = true } = {}) => {
      if (recordHistory) updateHistory({ type: 'push', payload: { book, chapter, verse } })
      setHasAutoScrolledBasePanel(false)
      setBook(book)
      setChapter(chapter)
      setVerse(verse)
    },
    [updateHistory, setHasAutoScrolledBasePanel, setBook, setChapter, setVerse]
  )
}
