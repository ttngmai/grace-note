import { nanoid } from 'nanoid'
import { Hymn, HymnPlaylistItem } from '@shared/models'

export const RESPONSIVE_READING_MIN = 701
export const RESPONSIVE_READING_MAX = 837
const MAX_RANGE_LENGTH = 40

export function isResponsiveReading(hymnNumber: number): boolean {
  return hymnNumber >= RESPONSIVE_READING_MIN && hymnNumber <= RESPONSIVE_READING_MAX
}

export function createPlaylistItem(hymn: Hymn): HymnPlaylistItem {
  return { id: nanoid(), hymn }
}

export type ParsedHymnNumbers = {
  numbers: number[]
  errors: string[]
}

export function parseHymnNumberQuery(input: string): ParsedHymnNumbers {
  const trimmed = input.trim()
  if (!trimmed) {
    return { numbers: [], errors: ['찬송가 번호를 입력해주세요.'] }
  }

  const numbers: number[] = []
  const errors: string[] = []
  const parts = trimmed
    .split(/[,，]/)
    .map((part) => part.trim())
    .filter(Boolean)

  if (parts.length === 0) {
    return { numbers: [], errors: ['찬송가 번호를 입력해주세요.'] }
  }

  for (const part of parts) {
    const rangeMatch = part.match(/^(\d+)\s*-\s*(\d+)$/)
    if (rangeMatch) {
      let start = Number(rangeMatch[1])
      let end = Number(rangeMatch[2])
      if (start > end) {
        const swap = start
        start = end
        end = swap
      }
      if (start < 1) {
        errors.push(`${part}은 올바른 범위가 아닙니다.`)
        continue
      }
      if (end - start + 1 > MAX_RANGE_LENGTH) {
        errors.push(`${part} 범위는 ${MAX_RANGE_LENGTH}곡 이하로 입력해주세요.`)
        continue
      }
      for (let number = start; number <= end; number += 1) {
        numbers.push(number)
      }
      continue
    }

    if (/^\d+$/.test(part)) {
      const number = Number(part)
      if (number < 1) {
        errors.push(`${part}번은 올바른 번호가 아닙니다.`)
        continue
      }
      numbers.push(number)
      continue
    }

    errors.push(`${part}은 올바른 번호가 아닙니다.`)
  }

  return { numbers, errors }
}

function isHymn(value: unknown): value is Hymn {
  if (!value || typeof value !== 'object') return false
  const hymn = value as Partial<Hymn>
  return (
    typeof hymn.hymn_number === 'string' &&
    typeof hymn.title === 'string' &&
    typeof hymn.lyrics === 'string'
  )
}

function isPlaylistItem(value: unknown): value is HymnPlaylistItem {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<HymnPlaylistItem>
  return typeof item.id === 'string' && isHymn(item.hymn)
}

export function loadHymnPlaylist(): HymnPlaylistItem[] {
  const stored = window.electron.store.get('hymnPlaylist') as unknown
  if (!Array.isArray(stored)) return []

  let migrated = false
  const items: HymnPlaylistItem[] = []

  for (const item of stored) {
    if (isPlaylistItem(item)) {
      items.push(item)
      continue
    }
    if (isHymn(item)) {
      migrated = true
      items.push(createPlaylistItem(item))
    }
  }

  if (migrated) {
    window.electron.store.set('hymnPlaylist', items)
  }

  return items
}
