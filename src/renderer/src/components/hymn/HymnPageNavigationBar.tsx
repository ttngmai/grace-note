import { useEffect, useState } from 'react'
import NavigationBar from '../common/NavigationBar'
import HymnPlayer from './HymnPlayer'
import HymnNumberSearch from './HymnNumberSearch'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import {
  hymnAtom,
  hymnPageViewModeAtom,
  playlistRepeatModeAtom,
  scoreViewModeAtom,
  showHymnIndexAtom,
  showHymnPlaylistAtom
} from '@renderer/store'
import * as Separator from '@radix-ui/react-separator'

import tw from 'twin.macro'
import Button from '../common/Button2'
import { IconList, IconListSearch, IconMinus, IconPlus, IconSettings } from '@tabler/icons-react'
import HymnSearchIcon from '@public/icon/HymnSearchIcon.svg?react'
import { isResponsiveReading } from '@renderer/utils/hymnPlaylist'
import { useHymnPlaylist } from './useHymnPlaylist'
import ModalPortal from '@renderer/utils/ModalPortal'
import HymnViewerStylesModal from './HymnViewerStylesModal'

let pendingHymnRequest: Promise<string | null> | null = null
let pendingHymnHandled = false

function loadPendingHymn(): Promise<string | null> {
  if (!pendingHymnRequest) pendingHymnRequest = window.context.consumePendingHymn()
  return pendingHymnRequest
}

export default function HymnPageNavigation(): JSX.Element {
  const hymn = useAtomValue(hymnAtom)
  const setHymn = useSetAtom(hymnAtom)
  const [showHymnIndex, setShowHymnIndex] = useAtom(showHymnIndexAtom)
  const [showHymnPlaylist, setShowHymnPlaylist] = useAtom(showHymnPlaylistAtom)
  const setScoreViewMode = useSetAtom(scoreViewModeAtom)
  const setPageMode = useSetAtom(hymnPageViewModeAtom)
  const playlistRepeatMode = useAtomValue(playlistRepeatModeAtom)
  const { addHymn, playlist, currentIndex, playAt, removeAt } = useHymnPlaylist()

  const openHymnByNumber = async (hymnNumber: string): Promise<void> => {
    const result = await window.context.findHymn(hymnNumber)
    if (!result || result.length === 0) return
    const selected = result[0]
    setHymn(selected)
    setPageMode('score')
    if (isResponsiveReading(Number(selected.hymn_number))) {
      setScoreViewMode('textMode')
    }
  }

  useEffect(() => {
    let alive = true
    void loadPendingHymn().then((hymnNumber) => {
      if (!alive || !hymnNumber || pendingHymnHandled) return
      pendingHymnHandled = true
      void openHymnByNumber(hymnNumber)
    })
    window.context.onOpenHymn((hymnNumber) => {
      void openHymnByNumber(hymnNumber)
    })
    return () => {
      alive = false
    }
  }, [])

  const [audio, setAudio] = useState<{ hymnNumber: string; url: string } | null>(null)
  const [replayKey, setReplayKey] = useState(0)
  const [openStylesModal, setOpenStylesModal] = useState<boolean>(false)
  const selectedHymnNumber = hymn?.hymn_number
  const hymnAudioPath = audio && audio.hymnNumber === selectedHymnNumber ? audio.url : ''

  useEffect(() => {
    if (!selectedHymnNumber) return
    let active = true
    void window.context.getAudioFilePath(`hymn/${selectedHymnNumber}.mp3`).then((url) => {
      if (active) setAudio({ hymnNumber: selectedHymnNumber, url })
    })
    return () => {
      active = false
    }
  }, [selectedHymnNumber])

  const shouldRepeatPlaylist =
    playlistRepeatMode &&
    !!hymnAudioPath &&
    playlist[currentIndex]?.hymn.hymn_number === selectedHymnNumber

  const handleHymnEnded = (): void => {
    const nextIndex = (currentIndex + 1) % playlist.length
    if (nextIndex === currentIndex) {
      setReplayKey((key) => key + 1)
    } else {
      playAt(nextIndex)
    }
  }

  const hymnNumber = hymn ? parseInt(hymn.hymn_number) : 0
  const responsiveReading = isResponsiveReading(hymnNumber)
  const playlistIndex = hymn
    ? playlist.findIndex((item) => Number(item.hymn.hymn_number) === Number(hymn.hymn_number))
    : -1
  const hymnInPlaylist = playlistIndex >= 0

  return (
    <>
      <NavigationBar sx={tw`h-110pxr`}>
        <div className="flex flex-col gap-8pxr h-full">
          <div className="flex items-center">
            <HymnNumberSearch />

            <Separator.Root
              className="shrink-0 inline-block data-[orientation=vertical]:h-full data-[orientation=vertical]:w-px mx-12pxr bg-gray-300"
              decorative
              orientation="vertical"
            />

            <div className="flex items-center gap-8pxr">
              <Button
                type="button"
                onClick={() => {
                  setShowHymnIndex(!showHymnIndex)
                }}
                title="목차"
                size="icon"
              >
                <IconList size={18} />
              </Button>
              <Button
                type="button"
                onClick={() => setShowHymnPlaylist(!showHymnPlaylist)}
                size="icon"
                title="플레이리스트"
                aria-pressed={showHymnPlaylist}
                className={showHymnPlaylist ? 'bg-blue-100' : ''}
              >
                <HymnSearchIcon className="w-18pxr h-18pxr" />
              </Button>
              <Button
                type="button"
                size="icon"
                title="찬송가 검색"
                onClick={() => window.context.openHymnSearchWindow()}
              >
                <IconListSearch size={18} />
              </Button>
            </div>
          </div>

          <div className="flex items-center mt-8pxr">
            <div className="w-320pxr h-40pxr shrink-0">
              <HymnPlayer
                url={hymnAudioPath}
                playbackRate={1.0}
                autoPlay
                replayKey={replayKey}
                onEnded={shouldRepeatPlaylist ? handleHymnEnded : undefined}
              />
            </div>

            <div className="flex items-center shrink-0 gap-8pxr w-fit ml-16pxr">
              <Button
                type="button"
                onClick={() => {
                  if (!hymn) return
                  if (hymnInPlaylist) removeAt(playlistIndex)
                  else addHymn(hymn)
                }}
                size="icon"
                title={
                  responsiveReading
                    ? '교독문은 플레이리스트에 담을 수 없습니다.'
                    : hymnInPlaylist
                      ? '플레이리스트에서 빼기'
                      : '이 곡 담기'
                }
                disabled={!hymn || responsiveReading}
              >
                {hymnInPlaylist ? <IconMinus size={18} /> : <IconPlus size={18} />}
              </Button>
              <Button
                type="button"
                size="icon"
                title="배경·글자 색"
                onClick={() => setOpenStylesModal(true)}
              >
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
