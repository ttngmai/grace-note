import type { SearchRange } from '@renderer/utils/bibleRange'
import { createPersistentAtom } from '@renderer/utils/createPersistentAtom'
import { loadHymnPlaylist } from '@renderer/utils/hymnPlaylist'
import {
  createInitialPanelGrid,
  expandPanelGrid,
  migratePanelGridCategories
} from '@renderer/utils/panelUtils'
import { PANEL_CATEGORIES_AND_VERSIONS, PANEL_COLUMNS } from '@shared/constants'
import { Bible, Hymn, HymnPlaylistItem, Theme } from '@shared/models'
import {
  FindKeywordFromBibleParams,
  ColumnSelectorState,
  ScoreViewMode,
  FindLexicalCodeFromBibleParams,
  PanelCategory,
  PagedResult,
  PanelGrid,
  FindKeywordFromHymnParams,
  HymnPageViewMode,
  ViewerSettings
} from '@shared/types'
import { atom } from 'jotai'

function loadPanelGrid(): PanelGrid {
  const stored = window.electron.store.get('panelGrid') as PanelGrid | undefined
  if (!stored) return createInitialPanelGrid()

  const migrated = expandPanelGrid(migratePanelGridCategories(stored))
  if (migrated !== stored) {
    window.electron.store.set('panelGrid', migrated)
  }
  return migrated
}

export const panelGridAtom = createPersistentAtom<PanelGrid>('panelGrid', loadPanelGrid())
export const columnSelectorAtom = atom<ColumnSelectorState>({
  visible: false,
  selectedIndices: []
})
export const columnSizesAtom = createPersistentAtom<number[]>(
  'columnSizes',
  Array.from({ length: PANEL_COLUMNS }, () => 1)
)
export const requestedColumnSizesAtom = atom<number[] | null>(null)
export const panelTitleSizeAtom = createPersistentAtom<number>('panelTitleSize', 14)
export const panelTextSizeAtom = createPersistentAtom<number>('panelTextSize', 16)
export const hasAutoScrolledBasePanelAtom = atom<boolean>(false)
export const panelNavHoverAtom = atom<{
  panelId: string | null
  columnIndex: number | null
}>({
  panelId: null,
  columnIndex: null
})

export const bookAtom = createPersistentAtom<number>('book', 1)
export const chapterAtom = createPersistentAtom<number>('chapter', 1)
export const verseAtom = createPersistentAtom<number>('verse', 1)

export const bibleVerseTextSizeAtom = createPersistentAtom<number>('bibleVerseTextSize', 16)
export const bibleVerseViewerAtom = createPersistentAtom<Record<string, ViewerSettings>>(
  'bibleVerseViewer',
  {
    keywordMatchedVerses: { backgroundColor: '#fff', textColor: '#000' },
    fullChaptersWithKeyword: { backgroundColor: '#fff', textColor: '#000' }
  }
)
export const bibleVerseSearchParamsAtom = createPersistentAtom<FindKeywordFromBibleParams>(
  'bibleVerseSearchParams',
  {
    version: PANEL_CATEGORIES_AND_VERSIONS[PanelCategory.BIBLE][0],
    bookRange: [1, 66],
    keywords: [],
    matchType: 'all'
  }
)
export const bibleVerseSearchResultAtom = atom<PagedResult<Bible>>({
  data: [],
  totalCount: 0,
  currentPage: 1,
  totalPages: 0
})

export const lexicalCodeAtom = createPersistentAtom<string>('lexicalCode', '')
export const lexicalCodeTextSizeAtom = createPersistentAtom<number>('lexicalCodeTextSize', 16)
export const lexiconViewerAtom = createPersistentAtom<Record<string, ViewerSettings>>(
  'lexiconViewer',
  {
    keywordMatchedVerses: { backgroundColor: '#fff', textColor: '#000' },
    fullChaptersWithKeyword: { backgroundColor: '#fff', textColor: '#000' }
  }
)
export const lexicalCodeSearchParamsAtom = createPersistentAtom<FindLexicalCodeFromBibleParams>(
  'lexicalCodeSearchParams',
  {
    version: PANEL_CATEGORIES_AND_VERSIONS[PanelCategory.CODED_BIBLE][0],
    bookRange: [1, 66],
    codes: [],
    matchType: 'all'
  }
)
export const lexicalCodeSearchResultAtom = atom<PagedResult<Bible>>({
  data: [],
  totalCount: 0,
  currentPage: 1,
  totalPages: 0
})

export const hymnAtom = createPersistentAtom<Hymn | null>('hymn', null)
export const hymnPageViewModeAtom = createPersistentAtom<HymnPageViewMode>(
  'hymnPageViewMode',
  'list'
)
export const scoreViewModeAtom = createPersistentAtom<ScoreViewMode>('scoreViewMode', 'imageMode')
export const showHymnIndexAtom = createPersistentAtom<boolean>('showHymnIndex', false)
export const showHymnPlaylistAtom = createPersistentAtom<boolean>('showHymnPlaylist', false)
export const hymnTextSizeAtom = createPersistentAtom<number>('hymnTextSize', 16)
export const hymnScoreZoomAtom = createPersistentAtom<number>('hymnScoreZoom', 1)
export const hymnIndexOpenMapAtom = createPersistentAtom<Record<string, boolean>>(
  'hymnIndexOpenMap',
  {}
)
export const hymnViewerAtom = createPersistentAtom<Record<string, ViewerSettings>>('hymnViewer', {
  hymnIndex: { backgroundColor: '#fff', textColor: '#000' },
  hymn: { backgroundColor: '#fff', textColor: '#000' }
})
const hymnSearchDefaults: FindKeywordFromHymnParams = {
  searchTarget: 'both',
  keywords: [],
  matchType: 'all'
}

if (!window.electron.store.get('hymnSearchOptionsV2')) {
  const stored = window.electron.store.get('hymnSearchParams') as
    | FindKeywordFromHymnParams
    | undefined
  window.electron.store.set('hymnSearchParams', {
    ...hymnSearchDefaults,
    keywords: Array.isArray(stored?.keywords) ? stored.keywords : []
  })
  window.electron.store.set('hymnSearchOptionsV2', true)
}

export const hymnSearchParamsAtom = createPersistentAtom<FindKeywordFromHymnParams>(
  'hymnSearchParams',
  hymnSearchDefaults
)
export const hymnSearchViewModeAtom = createPersistentAtom<'paged' | 'infinite'>(
  'hymnSearchViewMode',
  'paged'
)
export const hymnSearchStylesAtom = createPersistentAtom<Record<'list' | 'lyrics', ViewerSettings>>(
  'hymnSearchStyles',
  {
    list: { backgroundColor: '#ffffff', textColor: '#111827' },
    lyrics: { backgroundColor: '#ffffff', textColor: '#111827' }
  }
)

export const hymnSearchResultAtom = atom<PagedResult<Hymn>>({
  data: [],
  totalCount: 0,
  currentPage: 1,
  totalPages: 0
})

// 플레이리스트 관련 atoms
export const hymnPlaylistAtom = createPersistentAtom<HymnPlaylistItem[]>(
  'hymnPlaylist',
  loadHymnPlaylist()
)
export const currentPlaylistIndexAtom = createPersistentAtom<number>('currentPlaylistIndex', 0)
export const playlistRepeatModeAtom = createPersistentAtom<boolean>('playlistRepeatMode', true)
export const playingAtom = createPersistentAtom<boolean>('playing', false)

export const themeAtom = createPersistentAtom<Theme | null>('theme', null)
export const themeTextSizeAtom = createPersistentAtom<number>('themeTextSize', 16)

function loadThemeDictionaryRange(): SearchRange {
  const stored = window.electron.store.get('themeDictionaryRange')
  if (stored === 'ALL' || stored === 'OT' || stored === 'NT') return stored
  window.electron.store.set('themeDictionaryRange', 'OT')
  return 'OT'
}

export const themeDictionaryRangeAtom = createPersistentAtom<SearchRange>(
  'themeDictionaryRange',
  loadThemeDictionaryRange()
)

const themeViewerDefaults: Record<string, ViewerSettings> = {
  themeIndex: { backgroundColor: '#fff', textColor: '#000' },
  theme: { backgroundColor: '#fff', textColor: '#000' },
  themeVerses: { backgroundColor: '#fff', textColor: '#000' }
}

function loadThemeViewer(): Record<string, ViewerSettings> {
  const stored = window.electron.store.get('themeViewer') as
    | Record<string, ViewerSettings>
    | undefined
  if (!stored) return themeViewerDefaults

  const theme = stored.theme ?? themeViewerDefaults.theme
  const migrated = {
    themeIndex: stored.themeIndex ?? themeViewerDefaults.themeIndex,
    theme,
    themeVerses: stored.themeVerses ?? { ...theme }
  }

  if (!stored.themeIndex || !stored.theme || !stored.themeVerses) {
    window.electron.store.set('themeViewer', migrated)
  }
  return migrated
}

export const themeViewerAtom = createPersistentAtom<Record<string, ViewerSettings>>(
  'themeViewer',
  loadThemeViewer()
)

// 플레이리스트 뷰어(좌측 영역)의 배경/글자 색
export const playlistViewerAtom = createPersistentAtom<Record<string, ViewerSettings>>(
  'playlistViewer',
  {
    playlist: { backgroundColor: '#fff', textColor: '#000' }
  }
)
