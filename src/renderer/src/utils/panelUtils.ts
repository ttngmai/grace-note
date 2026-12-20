import {
  BIBLE_DICTIONARY_VERSION,
  LEXICON_EXPLANATION_SOURCES,
  LEXICON_EXPLANATION_VERSION,
  MAX_PANELS,
  PANEL_COLUMNS
} from '@shared/constants'
import { PanelCategory, PanelColorSet, PanelGrid, PanelLayout, PanelSettings } from '@shared/types'

export const DEFAULT_PANEL_ACCENT_COLORS = {
  accent1Color: '#ff2056',
  accent2Color: '#155dfc'
}

export function supportsPanelAccentColors(category: PanelCategory): boolean {
  return category === PanelCategory.COMMENTARY || category === PanelCategory.LEXICON
}

export function isBibleDictionaryPanel(
  setting: Pick<PanelSettings, 'category' | 'version'>
): boolean {
  return (
    setting.category === PanelCategory.COMMENTARY && setting.version === BIBLE_DICTIONARY_VERSION
  )
}

export type ResolvedPanelColors = {
  backgroundColor: string
  textColor: string
  accent1Color: string
  accent2Color: string
}

export function resolvePanelColors(setting: PanelSettings): ResolvedPanelColors {
  return {
    backgroundColor: setting.backgroundColor,
    textColor: setting.textColor,
    accent1Color: setting.accent1Color ?? DEFAULT_PANEL_ACCENT_COLORS.accent1Color,
    accent2Color: setting.accent2Color ?? DEFAULT_PANEL_ACCENT_COLORS.accent2Color
  }
}

export function resolvePaneColors(
  setting: PanelSettings,
  paneColors?: PanelColorSet
): ResolvedPanelColors {
  const base = resolvePanelColors(setting)
  return {
    backgroundColor: paneColors?.backgroundColor ?? base.backgroundColor,
    textColor: paneColors?.textColor ?? base.textColor,
    accent1Color: paneColors?.accent1Color ?? base.accent1Color,
    accent2Color: paneColors?.accent2Color ?? base.accent2Color
  }
}

export function applyPanelColorsToDictionaryPanes(setting: PanelSettings): PanelSettings {
  const colors = resolvePanelColors(setting)
  return {
    ...setting,
    dictionaryDefinitionColors: { ...colors },
    dictionaryOccurrenceColors: { ...colors }
  }
}

export function applyDictionaryTopColorsToPanel(setting: PanelSettings): PanelSettings {
  const top = resolvePaneColors(setting, setting.dictionaryDefinitionColors)
  return {
    ...setting,
    backgroundColor: top.backgroundColor,
    textColor: top.textColor,
    accent1Color: top.accent1Color,
    accent2Color: top.accent2Color
  }
}

export function changePanelCategoryAndVersion(
  setting: PanelSettings,
  category: PanelCategory,
  version: string
): PanelSettings {
  const wasDictionary = isBibleDictionaryPanel(setting)
  const willBeDictionary =
    category === PanelCategory.COMMENTARY && version === BIBLE_DICTIONARY_VERSION
  let next: PanelSettings = { ...setting, category, version }

  if (wasDictionary && !willBeDictionary) {
    next = applyDictionaryTopColorsToPanel(next)
  }
  if (!wasDictionary && willBeDictionary) {
    next = applyPanelColorsToDictionaryPanes(next)
  }

  return next
}

const LEGACY_PANEL_CATEGORIES: Record<string, PanelCategory> = {
  주석: PanelCategory.COMMENTARY,
  코드역본: PanelCategory.CODED_BIBLE,
  원어사전: PanelCategory.LEXICON
}

export function migratePanelGridCategories(grid: PanelGrid): PanelGrid {
  if (!grid?.settings) return grid

  let changed = false
  const settings = { ...grid.settings }

  for (const [id, setting] of Object.entries(settings)) {
    const category = LEGACY_PANEL_CATEGORIES[setting.category]
    let version: string | undefined
    if (
      (category ?? setting.category) === PanelCategory.COMMENTARY &&
      setting.version === '원어 용어사전'
    ) {
      version = BIBLE_DICTIONARY_VERSION
    } else if (LEXICON_EXPLANATION_SOURCES.some((source) => source === setting.version)) {
      version = LEXICON_EXPLANATION_VERSION
    }
    if (!category && !version) continue
    settings[id] = {
      ...setting,
      ...(category ? { category } : {}),
      ...(version ? { version } : {})
    }
    changed = true
  }

  return changed ? { ...grid, settings } : grid
}

export function createInitialPanelGrid(): PanelGrid {
  const panels: PanelLayout[] = Array.from({ length: MAX_PANELS }, (_, i) => {
    const row = Math.floor(i / PANEL_COLUMNS)
    const col = i % PANEL_COLUMNS
    return {
      id: `panel-${i}`,
      row,
      col,
      state: 'normal'
    }
  })

  const settings: Record<string, PanelSettings> = Object.fromEntries(
    panels.map((panel) => [
      panel.id,
      {
        id: panel.id,
        isBase: panel.row === 0 && panel.col === 0,
        category: PanelCategory.NONE,
        version: '',
        backgroundColor: '#fff',
        textColor: '#000'
      }
    ])
  )

  return { panels, settings }
}

export function expandPanelGrid(grid: PanelGrid): PanelGrid {
  if (grid.panels.length >= MAX_PANELS) return grid

  const existingSlots = new Set(grid.panels.map(({ row, col }) => row * PANEL_COLUMNS + col))
  const usedIds = new Set([...Object.keys(grid.settings), ...grid.panels.map(({ id }) => id)])
  const defaults = createInitialPanelGrid()
  const panels = [...grid.panels]
  const settings = { ...grid.settings }
  let nextId = 0

  for (const panel of defaults.panels) {
    if (existingSlots.has(panel.row * PANEL_COLUMNS + panel.col)) continue

    while (usedIds.has(`panel-${nextId}`)) nextId++
    const id = `panel-${nextId++}`
    usedIds.add(id)

    panels.push({ ...panel, id, state: 'hidden' })
    settings[id] = { ...defaults.settings[panel.id], id, isBase: false }
  }

  return { panels, settings }
}

export function swapPanelPositions(panels: PanelLayout[], id1: string, id2: string): PanelLayout[] {
  const p1 = panels.find((p) => p.id === id1)
  const p2 = panels.find((p) => p.id === id2)
  if (!p1 || !p2) return panels

  return panels.map((p) => {
    if (p.id === id1) {
      return {
        ...p,
        row: p2.row,
        col: p2.col,
        mergeRange: p2.mergeRange,
        state: p2.state
      }
    }
    if (p.id === id2) {
      return {
        ...p,
        row: p1.row,
        col: p1.col,
        mergeRange: p1.mergeRange,
        state: p1.state
      }
    }
    return p
  })
}

export function mergePanels(
  panels: PanelLayout[],
  masterId: string,
  range: { startRow: number; startCol: number; endRow: number; endCol: number }
): PanelLayout[] {
  return panels.map((panel) => {
    if (
      panel.row >= range.startRow &&
      panel.row <= range.endRow &&
      panel.col >= range.startCol &&
      panel.col <= range.endCol
    ) {
      if (panel.id === masterId) {
        return {
          ...panel,
          state: 'master',
          mergeRange: range
        }
      } else {
        return {
          ...panel,
          state: 'hidden',
          mergeRange: undefined
        }
      }
    }
    return panel
  })
}

export function unmergePanel(panels: PanelLayout[], masterId: string): PanelLayout[] {
  const master = panels.find((p) => p.id === masterId)
  if (!master || master.state !== 'master' || !master.mergeRange) return panels

  const { startRow, startCol, endRow, endCol } = master.mergeRange

  return panels.map((panel) => {
    if (
      panel.row >= startRow &&
      panel.row <= endRow &&
      panel.col >= startCol &&
      panel.col <= endCol
    ) {
      return {
        ...panel,
        state: 'normal',
        mergeRange: undefined
      }
    }
    return panel
  })
}
