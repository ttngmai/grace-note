import {
  bibleNavHistoryAtom,
  BibleQuery,
  canGoBackAtom,
  canGoForwardAtom,
  currentQueryAtom
} from '@renderer/store/bibleNavHistory'
import { useAtomValue, useSetAtom } from 'jotai'
import { useCallback } from 'react'
import useSearchBible from './useSearchBible'

type BibleNav = {
  current: BibleQuery | null
  canGoBack: boolean
  canGoForward: boolean
  pushAndSearch: (q: BibleQuery) => void
  goBackAndSearch: () => void
  goForwardAndSearch: () => void
}

export default function useBibleNav(): BibleNav {
  const searchBible = useSearchBible()
  const nav = useAtomValue(bibleNavHistoryAtom)
  const cur = useAtomValue(currentQueryAtom)
  const canBack = useAtomValue(canGoBackAtom)
  const canForward = useAtomValue(canGoForwardAtom)
  const dispatch = useSetAtom(bibleNavHistoryAtom)

  const pushAndSearch = useCallback(
    ({ book, chapter, verse }: BibleQuery) => {
      searchBible(book, chapter, verse)
    },
    [searchBible]
  )

  const goBackAndSearch = useCallback(() => {
    if (!canBack) return
    // 이동 전에 목표 index 계산
    const nextIndex = Math.max(0, nav.index - 1)
    const next = nav.items[nextIndex]
    dispatch({ type: 'back' })
    searchBible(next.book, next.chapter, next.verse, { recordHistory: false })
  }, [canBack, nav.index, nav.items, dispatch, searchBible])

  const goForwardAndSearch = useCallback(() => {
    if (!canForward) return
    const nextIndex = Math.min(nav.items.length - 1, nav.index + 1)
    const next = nav.items[nextIndex]
    dispatch({ type: 'forward' })
    searchBible(next.book, next.chapter, next.verse, { recordHistory: false })
  }, [canForward, nav.index, nav.items, dispatch, searchBible])

  return {
    current: cur,
    canGoBack: canBack,
    canGoForward: canForward,
    pushAndSearch,
    goBackAndSearch,
    goForwardAndSearch
  }
}
