import { useEffect, useState } from 'react'
import NavigationBar from '../common/NavigationBar'
import HymnPlayer from './HymnPlayer'
import HymnNumberSearch from './HymnNumberSearch'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import {
  hymnAtom,
  scoreViewModeAtom,
  showHymnIndexAtom,
  showHymnPlaylistAtom,
  hymnPlaylistAtom,
  currentPlaylistIndexAtom,
  continuousPlayAtom,
  playlistRepeatModeAtom,
  playingAtom
} from '@renderer/store'
import * as Separator from '@radix-ui/react-separator'

import HymnTextSizeSelector from './HymnTextSizeSelector'
import tw from 'twin.macro'
import HymnKeywordSearch from './HymnKeywordSearch'
import ScoreViewModeToggleButton from './ScoreViewModeToggleButton'
import Button from '../common/Button2'
import { IconCheck, IconList, IconListSearch, IconPlus, IconSettings } from '@tabler/icons-react'
import { isResponsiveReading } from '@renderer/utils/hymnPlaylist'
import { useHymnPlaylist } from './useHymnPlaylist'
import ModalPortal from '@renderer/utils/ModalPortal'
import HymnViewerStylesModal from './HymnViewerStylesModal'

export default function HymnPageNavigation(): JSX.Element {
  const hymn = useAtomValue(hymnAtom)
  const setHymn = useSetAtom(hymnAtom)
  const [showHymnIndex, setShowHymnIndex] = useAtom(showHymnIndexAtom)
  const [showHymnPlaylist, setShowHymnPlaylist] = useAtom(showHymnPlaylistAtom)
  const scoreViewMode = useAtomValue(scoreViewModeAtom)
  const { addHymn, isInPlaylist } = useHymnPlaylist()

  // 플레이리스트 관련 상태
  const playlist = useAtomValue(hymnPlaylistAtom)
  const [currentPlaylistIndex, setCurrentPlaylistIndex] = useAtom(currentPlaylistIndexAtom)
  const continuousPlay = useAtomValue(continuousPlayAtom)
  const playlistRepeatMode = useAtomValue(playlistRepeatModeAtom)
  const setPlaying = useSetAtom(playingAtom)
  const [replayKey, setReplayKey] = useState<number>(0)

  const [hymnAudioPath, setHymnAudioPath] = useState<string>('')
  const [openStylesModal, setOpenStylesModal] = useState<boolean>(false)
  const [isRepeatOn, setIsRepeatOn] = useState<boolean>(false)

  useEffect(() => {
    if (hymn == null) {
      return
    }

    ;(async (): Promise<void> => {
      const hymnAudioPath = await window.context.getAudioFilePath(`hymn/${hymn.hymn_number}.mp3`)
      setHymnAudioPath(hymnAudioPath || '')
    })()
  }, [hymn])

  const handleHymnEnded = async (): Promise<void> => {
    if (hymn == null) return

    // 한 곡 반복이 켜져 있으면 다음 곡으로 넘어가지 않음
    if (isRepeatOn) return

    const currentItem = playlist[currentPlaylistIndex]
    const continuePlaylist =
      continuousPlay && currentItem != null && currentItem.hymn.hymn_number === hymn.hymn_number

    if (continuePlaylist) {
      const isLastSong = currentPlaylistIndex >= playlist.length - 1
      if (isLastSong && !playlistRepeatMode) {
        setPlaying(false)
        return
      }

      const nextIndex = isLastSong ? 0 : currentPlaylistIndex + 1
      const nextItem = playlist[nextIndex]
      if (nextItem) {
        setCurrentPlaylistIndex(nextIndex)
        setHymn(nextItem.hymn)
        if (nextItem.hymn.hymn_number === hymn.hymn_number) {
          setReplayKey((key) => key + 1)
        }
      }
      return
    }

    const nextHymnNumber = String(Number(hymn.hymn_number) + 1)

    try {
      const result = await window.context.findHymn(nextHymnNumber)
      if (result && result.length > 0) {
        setHymn(result[0])
      }
    } catch (error) {
      console.log('다음 찬송가를 찾을 수 없습니다:', error)
    }
  }

  const handleRepeatChange = (repeat: boolean): void => {
    setIsRepeatOn(repeat)
  }

  const hymnNumber = hymn ? parseInt(hymn.hymn_number) : 0
  const responsiveReading = isResponsiveReading(hymnNumber)

  return (
    <>
      <NavigationBar sx={tw`h-110pxr`}>
        <div className="flex flex-col gap-8pxr h-full">
          <div className="flex items-center">
            <div className="flex items-center shrink-0 w-fit">
              <Button
                type="button"
                onClick={() => {
                  setShowHymnIndex(!showHymnIndex)
                }}
                title="목차"
                size="icon"
              >
                <IconListSearch size={18} />
              </Button>
            </div>

            <Separator.Root
              className="shrink-0 inline-block data-[orientation=vertical]:h-full data-[orientation=vertical]:w-px mx-12pxr bg-gray-300"
              decorative
              orientation="vertical"
            />

            <HymnNumberSearch />

            <Separator.Root
              className="shrink-0 inline-block data-[orientation=vertical]:h-full data-[orientation=vertical]:w-px mx-12pxr bg-gray-300"
              decorative
              orientation="vertical"
            />

            <HymnKeywordSearch />
          </div>

          <div className="flex">
            <div className="flex items-center shrink-0 gap-8pxr mt-8pxr">
              <div className="w-320pxr h-40pxr">
                <HymnPlayer
                  url={hymnAudioPath}
                  playbackRate={1.0}
                  autoPlay={true}
                  replayKey={replayKey}
                  onEnded={handleHymnEnded}
                  onRepeatChange={handleRepeatChange}
                />
              </div>
            </div>

            <div className="flex items-center shrink-0 gap-8pxr w-fit ml-16pxr">
              <Button
                type="button"
                onClick={() => setShowHymnPlaylist(!showHymnPlaylist)}
                size="icon"
                title="플레이리스트"
                aria-pressed={showHymnPlaylist}
                className={showHymnPlaylist ? 'bg-blue-100' : ''}
              >
                <IconList size={18} />
              </Button>
              <Button
                type="button"
                onClick={() => {
                  if (hymn && !isInPlaylist(hymn.hymn_number)) addHymn(hymn)
                }}
                size="icon"
                title={
                  responsiveReading
                    ? '교독문은 플레이리스트에 담을 수 없습니다.'
                    : hymn && isInPlaylist(hymn.hymn_number)
                      ? '이미 플레이리스트에 있습니다.'
                      : '이 곡 담기'
                }
                disabled={
                  !hymn || responsiveReading || (hymn != null && isInPlaylist(hymn.hymn_number))
                }
              >
                {hymn && isInPlaylist(hymn.hymn_number) ? (
                  <IconCheck size={18} />
                ) : (
                  <IconPlus size={18} />
                )}
              </Button>
              {!responsiveReading && <ScoreViewModeToggleButton />}
              {scoreViewMode === 'textMode' && <HymnTextSizeSelector />}
              <Button type="button" onClick={() => setOpenStylesModal(true)} size="icon">
                <IconSettings size={18} />
              </Button>
            </div>
          </div>
        </div>
      </NavigationBar>

      {openStylesModal && (
        <ModalPortal>
          <HymnViewerStylesModal onClose={() => setOpenStylesModal(false)} />
        </ModalPortal>
      )}
    </>
  )
}
