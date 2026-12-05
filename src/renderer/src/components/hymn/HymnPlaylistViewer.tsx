import { useAtom, useAtomValue } from 'jotai'
import { KeyboardEvent, useEffect, useState } from 'react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  IconGripVertical,
  IconPlayerPlay,
  IconPlus,
  IconRepeat,
  IconRepeatOff,
  IconTrash
} from '@tabler/icons-react'
import { Hymn, HymnPlaylistItem } from '@shared/models'
import {
  continuousPlayAtom,
  hymnAtom,
  playingAtom,
  playlistRepeatModeAtom,
  playlistViewerAtom
} from '@renderer/store'
import { isResponsiveReading, parseHymnNumberQuery } from '@renderer/utils/hymnPlaylist'
import Button from '../common/Button2'
import tw from 'twin.macro'
import { useHymnPlaylist } from './useHymnPlaylist'

interface SortableItemProps {
  item: HymnPlaylistItem
  index: number
  isCurrent: boolean
  isPlaying: boolean
  onPlay: (index: number) => void
  onRemove: (index: number) => void
}

function SortableItem({
  item,
  index,
  isCurrent,
  isPlaying,
  onPlay,
  onRemove
}: SortableItemProps): JSX.Element {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group flex items-center gap-4pxr py-4pxr pr-8pxr rounded ${
        isCurrent
          ? 'bg-blue-500/10 border-l-2 border-blue-500'
          : 'border-l-2 border-transparent hover:bg-black/5'
      } ${isDragging ? 'opacity-50' : ''}`}
    >
      <div
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing p-4pxr shrink-0"
        aria-label="순서 변경"
        onClick={(event) => event.stopPropagation()}
      >
        <IconGripVertical size={16} className="opacity-40" />
      </div>
      <button
        type="button"
        className="flex flex-1 items-center gap-6pxr min-w-0 text-left"
        onClick={() => onPlay(index)}
      >
        {isCurrent && isPlaying && <IconPlayerPlay size={14} className="shrink-0 text-blue-600" />}
        <span className="truncate">
          {index + 1}. {item.hymn.hymn_number}. {item.hymn.title}
        </span>
      </button>
      <button
        type="button"
        title="목록에서 빼기"
        className="shrink-0 rounded p-4pxr text-red-600 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
        onClick={() => onRemove(index)}
      >
        <IconTrash size={16} />
      </button>
    </div>
  )
}

export default function HymnPlaylistViewer(): JSX.Element {
  const {
    playlist,
    currentIndex,
    replacePlaylist,
    setCurrentIndex,
    addHymns,
    isInPlaylist,
    playAt,
    removeAt,
    clear
  } = useHymnPlaylist()
  const hymn = useAtomValue(hymnAtom)
  const playing = useAtomValue(playingAtom)
  const [continuousPlay, setContinuousPlay] = useAtom(continuousPlayAtom)
  const [playlistRepeatMode, setPlaylistRepeatMode] = useAtom(playlistRepeatModeAtom)
  const [playlistViewerSettings] = useAtom(playlistViewerAtom)

  const [inputHymnNumber, setInputHymnNumber] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string>('')
  const [confirmClear, setConfirmClear] = useState<boolean>(false)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates
    })
  )

  useEffect(() => {
    if (playlist.length === 0) setConfirmClear(false)
  }, [playlist.length])

  const addHymnByQuery = async (): Promise<void> => {
    const parsed = parseHymnNumberQuery(inputHymnNumber)
    const errors = [...parsed.errors]
    const hymnsToAdd: Hymn[] = []

    for (const hymnNumber of parsed.numbers) {
      if (isResponsiveReading(hymnNumber)) {
        errors.push(`${hymnNumber}번은 교독문이라 담을 수 없습니다.`)
        continue
      }

      try {
        const result = await window.context.findHymn(String(hymnNumber))
        if (!result || result.length === 0) {
          errors.push(`${hymnNumber}번을 찾을 수 없습니다.`)
          continue
        }
        if (
          isInPlaylist(result[0].hymn_number) ||
          hymnsToAdd.some((item) => Number(item.hymn_number) === hymnNumber)
        ) {
          errors.push(`${hymnNumber}번은 이미 플레이리스트에 있습니다.`)
          continue
        }
        hymnsToAdd.push(result[0])
      } catch (error) {
        console.error('찬송가 검색 오류:', error)
        errors.push(`${hymnNumber}번을 찾는 중 오류가 발생했습니다.`)
      }
    }

    if (hymnsToAdd.length > 0) {
      addHymns(hymnsToAdd)
      setInputHymnNumber('')
    }
    setErrorMessage(errors.join(' '))
  }

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter') {
      void addHymnByQuery()
    }
  }

  const handleDragEnd = (event: DragEndEvent): void => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = playlist.findIndex((item) => item.id === active.id)
    const newIndex = playlist.findIndex((item) => item.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return

    replacePlaylist(arrayMove(playlist, oldIndex, newIndex))

    if (currentIndex === oldIndex) {
      setCurrentIndex(newIndex)
    } else if (oldIndex < currentIndex && newIndex >= currentIndex) {
      setCurrentIndex(currentIndex - 1)
    } else if (oldIndex > currentIndex && newIndex <= currentIndex) {
      setCurrentIndex(currentIndex + 1)
    }
  }

  const handleClear = (): void => {
    clear()
    setConfirmClear(false)
  }

  return (
    <div
      className="flex flex-col h-full min-w-0"
      style={{
        backgroundColor: playlistViewerSettings['playlist']?.backgroundColor,
        color: playlistViewerSettings['playlist']?.textColor
      }}
    >
      <div className="space-y-8pxr px-8pxr py-16pxr min-w-0">
        <div className="flex items-center justify-center">
          <h3 className="font-bold">플레이리스트</h3>
        </div>

        <div className="flex items-center gap-4pxr min-w-0">
          <Button
            type="button"
            size="sm"
            variant={continuousPlay ? 'standard' : 'outline'}
            color={continuousPlay ? 'blue' : 'gray'}
            aria-pressed={continuousPlay}
            title="켜면 곡이 끝난 뒤 목록의 다음 곡을 재생합니다."
            onClick={() => setContinuousPlay(!continuousPlay)}
            sx={tw`min-w-fit flex-none`}
          >
            연속 재생
          </Button>
          <Button
            type="button"
            onClick={() => setPlaylistRepeatMode(!playlistRepeatMode)}
            size="icon"
            title={`목록 반복 (${playlistRepeatMode ? '켜짐' : '꺼짐'})`}
            aria-pressed={playlistRepeatMode}
            disabled={playlist.length === 0}
          >
            {playlistRepeatMode ? <IconRepeat size={16} /> : <IconRepeatOff size={16} />}
          </Button>
          <div className="flex-1" />
          <Button
            type="button"
            title="목록 비우기"
            onClick={() => setConfirmClear(true)}
            size="icon"
            color="red"
            variant="ghost"
            disabled={playlist.length === 0}
          >
            <IconTrash size={16} />
          </Button>
        </div>

        <div className="flex min-w-0">
          <input
            type="text"
            value={inputHymnNumber}
            placeholder="12, 15, 23-25"
            title="쉼표로 여러 곡, 하이픈으로 범위를 입력합니다."
            onChange={(event) => {
              setInputHymnNumber(event.target.value)
              setErrorMessage('')
            }}
            onKeyDown={handleInputKeyDown}
            className="flex-1 min-w-0 h-32pxr px-8pxr border border-gray-300 rounded-md rounded-r-none text-sm text-black"
          />
          <Button
            type="button"
            title="담기"
            onClick={() => void addHymnByQuery()}
            size="icon"
            sx={tw`rounded-l-none`}
          >
            <IconPlus size={16} />
          </Button>
        </div>

        {errorMessage && <p className="text-sm text-red-600">{errorMessage}</p>}

        {confirmClear && (
          <div className="flex items-center justify-between gap-8pxr text-sm">
            <span>목록을 비울까요?</span>
            <div className="flex gap-4pxr">
              <Button type="button" size="sm" color="red" onClick={handleClear}>
                비우기
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                color="gray"
                onClick={() => setConfirmClear(false)}
              >
                취소
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="h-full overflow-y-auto">
        {playlist.length === 0 ? (
          <p className="text-center py-4 opacity-60">
            플레이리스트가 비어 있습니다.
            <br />
            번호를 입력하거나, 악보·목차·검색에서 담아 주세요.
          </p>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={playlist.map((item) => item.id)}
              strategy={verticalListSortingStrategy}
            >
              <div>
                {playlist.map((item, index) => (
                  <div key={item.id}>
                    <SortableItem
                      item={item}
                      index={index}
                      isCurrent={
                        index === currentIndex && hymn?.hymn_number === item.hymn.hymn_number
                      }
                      isPlaying={playing}
                      onPlay={playAt}
                      onRemove={removeAt}
                    />
                  </div>
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>
    </div>
  )
}
