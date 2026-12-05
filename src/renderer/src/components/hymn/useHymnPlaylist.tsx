import { useRef } from 'react'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { IconCheck, IconPlus } from '@tabler/icons-react'
import { Hymn, HymnPlaylistItem } from '@shared/models'
import {
  currentPlaylistIndexAtom,
  hymnAtom,
  hymnPageViewModeAtom,
  hymnPlaylistAtom,
  playingAtom
} from '@renderer/store'
import { createPlaylistItem, isResponsiveReading } from '@renderer/utils/hymnPlaylist'

type HymnPlaylistActions = {
  playlist: HymnPlaylistItem[]
  currentIndex: number
  replacePlaylist: (next: HymnPlaylistItem[]) => void
  setCurrentIndex: (index: number) => void
  addHymns: (hymns: Hymn[]) => void
  addHymn: (hymn: Hymn) => string | null
  addHymnByNumber: (hymnNumber: string) => Promise<string | null>
  isInPlaylist: (hymnNumber: string) => boolean
  playAt: (index: number) => void
  removeAt: (index: number) => void
  clear: () => void
}

export function useHymnPlaylist(): HymnPlaylistActions {
  const [playlist, setPlaylist] = useAtom(hymnPlaylistAtom)
  const [currentIndex, setCurrentIndexAtom] = useAtom(currentPlaylistIndexAtom)
  const hymn = useAtomValue(hymnAtom)
  const setHymn = useSetAtom(hymnAtom)
  const setPlaying = useSetAtom(playingAtom)
  const hymnPageViewMode = useAtomValue(hymnPageViewModeAtom)
  const setHymnPageViewMode = useSetAtom(hymnPageViewModeAtom)

  const playlistRef = useRef(playlist)
  const currentIndexRef = useRef(currentIndex)
  const hymnRef = useRef(hymn)
  playlistRef.current = playlist
  currentIndexRef.current = currentIndex
  hymnRef.current = hymn

  const replacePlaylist = (next: HymnPlaylistItem[]): void => {
    playlistRef.current = next
    setPlaylist(next)
  }

  const setCurrentIndex = (index: number): void => {
    currentIndexRef.current = index
    setCurrentIndexAtom(index)
  }

  const isInPlaylist = (hymnNumber: string): boolean =>
    playlistRef.current.some((item) => Number(item.hymn.hymn_number) === Number(hymnNumber))

  const addHymns = (hymns: Hymn[]): void => {
    const seen = new Set(playlistRef.current.map((item) => Number(item.hymn.hymn_number)))
    const hymnsToAdd = hymns.filter((hymnToAdd) => {
      const hymnNumber = Number(hymnToAdd.hymn_number)
      if (seen.has(hymnNumber)) return false
      seen.add(hymnNumber)
      return true
    })
    if (hymnsToAdd.length === 0) return
    replacePlaylist([...playlistRef.current, ...hymnsToAdd.map(createPlaylistItem)])
  }

  const addHymn = (hymnToAdd: Hymn): string | null => {
    if (isResponsiveReading(Number(hymnToAdd.hymn_number))) {
      return '교독문은 플레이리스트에 담을 수 없습니다.'
    }
    if (isInPlaylist(hymnToAdd.hymn_number)) {
      return '이미 플레이리스트에 있는 찬송가입니다.'
    }
    addHymns([hymnToAdd])
    return null
  }

  const addHymnByNumber = async (hymnNumber: string): Promise<string | null> => {
    if (isResponsiveReading(Number(hymnNumber))) {
      return '교독문은 플레이리스트에 담을 수 없습니다.'
    }
    const result = await window.context.findHymn(hymnNumber)
    if (!result || result.length === 0) {
      return '찾을 수 없는 찬송가 번호입니다.'
    }
    return addHymn(result[0])
  }

  const playAt = (index: number): void => {
    const item = playlistRef.current[index]
    if (!item) return
    setCurrentIndex(index)
    setHymn(item.hymn)
    setPlaying(true)
    if (hymnPageViewMode !== 'score') {
      setHymnPageViewMode('score')
    }
  }

  const removeAt = (index: number): void => {
    const current = playlistRef.current
    const item = current[index]
    if (!item) return

    const next = current.filter((entry) => entry.id !== item.id)
    replacePlaylist(next)

    const cursor = currentIndexRef.current
    const audibleHymn = hymnRef.current
    const isCursor = index === cursor
    const isAudible =
      isCursor && audibleHymn != null && audibleHymn.hymn_number === item.hymn.hymn_number

    if (isAudible) {
      const upcoming = next[index]
      if (upcoming) {
        setCurrentIndex(index)
        setHymn(upcoming.hymn)
        setPlaying(upcoming.hymn.hymn_number === item.hymn.hymn_number)
      } else {
        setCurrentIndex(-1)
        setPlaying(false)
      }
      return
    }

    if (index < cursor) {
      setCurrentIndex(cursor - 1)
      return
    }

    if (isCursor) {
      setCurrentIndex(next.length === 0 ? -1 : Math.min(index, next.length - 1))
    }
  }

  const clear = (): void => {
    replacePlaylist([])
    setCurrentIndex(-1)
  }

  return {
    playlist,
    currentIndex,
    replacePlaylist,
    setCurrentIndex,
    addHymns,
    addHymn,
    addHymnByNumber,
    isInPlaylist,
    playAt,
    removeAt,
    clear
  }
}

type PlaylistAddIconButtonProps = {
  onClick: () => void
  variant?: 'plain' | 'circle'
  added?: boolean
  light?: boolean
}

export function PlaylistAddIconButton({
  onClick,
  variant = 'plain',
  added = false,
  light = true
}: PlaylistAddIconButtonProps): JSX.Element {
  const hoverColor = light ? 'hover:text-red-600' : 'hover:text-red-300'
  const circleClass =
    'inline-flex shrink-0 items-center justify-center w-18pxr h-18pxr rounded-full border border-current'
  const plainClass = 'inline-flex shrink-0 items-center justify-center p-2pxr'

  if (added) {
    return (
      <span
        title="이미 플레이리스트에 있습니다."
        className={variant === 'circle' ? circleClass : plainClass}
      >
        <IconCheck size={variant === 'circle' ? 12 : 14} />
      </span>
    )
  }

  return (
    <button
      type="button"
      title="플레이리스트에 담기"
      className={`${variant === 'circle' ? circleClass : plainClass} ${hoverColor}`}
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        onClick()
      }}
    >
      <IconPlus size={variant === 'circle' ? 12 : 14} />
    </button>
  )
}
