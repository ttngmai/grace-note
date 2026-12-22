import tw from 'twin.macro'
import { useAtomValue } from 'jotai'
import { useSortable } from '@dnd-kit/sortable'
import { IconGripVertical } from '@tabler/icons-react'
import {
  BIBLE_DICTIONARY_VERSION,
  isCodedBibleVersion,
  isLexiconExplanationVersion,
  LEXICON_EXPLANATION_VERSION
} from '@shared/constants'
import { PanelCategory, PanelLayout, PanelSettings } from '@shared/types'
import {
  DEFAULT_PANEL_ACCENT_COLORS,
  resolvePaneColors,
  supportsPanelAccentColors
} from '@renderer/utils/panelUtils'
import { panelNavHoverAtom } from '@renderer/store'
import PanelSettingsDropdown from './PanelSettingsDropdown'
import PanelCategorySelector from './PanelCategorySelector'
import Button from './Button'
import BiblePanel from '../bible/BiblePanel'
import BibleDictionaryPanel from '../commentary/BibleDictionaryPanel'
import StrongTabs from '../commentary/StrongTabs'
import CommentaryPanel from '../commentary/CommentaryPanel'
import CodedBiblePanel from '../bible/CodedBiblePanel'
import LexiconPanel from '../lexicon/LexiconPanel'

type PanelProps = {
  key?: string
  layout: PanelLayout
  setting: PanelSettings
  isOverlay?: boolean
  isDragging?: boolean
}

const Panel: React.FC<PanelProps> = ({
  layout,
  setting,
  isOverlay = false,
  isDragging = false
}: PanelProps) => {
  const panelNavHover = useAtomValue(panelNavHoverAtom)

  if (layout.state === 'hidden') return null

  const { id } = layout
  const { isBase, category, version, backgroundColor, textColor } = setting
  const isHighlighted =
    !isOverlay && (panelNavHover.panelId === id || panelNavHover.columnIndex === layout.col)

  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform } = isOverlay
    ? {
        attributes: {},
        listeners: {},
        setNodeRef: undefined,
        setActivatorNodeRef: undefined,
        transform: null
      }
    : useSortable({ id })

  const accentColors = supportsPanelAccentColors(category) ? setting : DEFAULT_PANEL_ACCENT_COLORS
  const style: React.CSSProperties & { '--panel-accent-1': string; '--panel-accent-2': string } = {
    zIndex: transform ? 9999 : 'auto',
    '--panel-accent-1': accentColors.accent1Color ?? DEFAULT_PANEL_ACCENT_COLORS.accent1Color,
    '--panel-accent-2': accentColors.accent2Color ?? DEFAULT_PANEL_ACCENT_COLORS.accent2Color
  }

  const renderPanel = (): JSX.Element => {
    switch (category) {
      case PanelCategory.BIBLE:
        return (
          <BiblePanel
            version={version}
            isBase={isBase}
            backgroundColor={backgroundColor}
            textColor={textColor}
          />
        )
      case PanelCategory.COMMENTARY:
        if (version === BIBLE_DICTIONARY_VERSION) {
          const definitionColors = resolvePaneColors(setting, setting.dictionaryDefinitionColors)
          return (
            <BibleDictionaryPanel
              panelId={id}
              backgroundColor={definitionColors.backgroundColor}
              textColor={definitionColors.textColor}
              definitionColors={definitionColors}
              occurrenceColors={resolvePaneColors(setting, setting.dictionaryOccurrenceColors)}
            />
          )
        }
        if (version === '성경관주') {
          return (
            <StrongTabs
              panelId={id}
              top={resolvePaneColors(setting, setting.dictionaryDefinitionColors)}
              bottom={resolvePaneColors(setting, setting.dictionaryOccurrenceColors)}
            />
          )
        }
        return (
          <CommentaryPanel
            version={version}
            backgroundColor={backgroundColor}
            textColor={textColor}
          />
        )
      case PanelCategory.CODED_BIBLE:
        return (
          <CodedBiblePanel
            version={version}
            isBase={isBase}
            backgroundColor={backgroundColor}
            textColor={textColor}
          />
        )
      case PanelCategory.LEXICON: {
        if (version === '원어분해' || isCodedBibleVersion(version)) {
          return (
            <CodedBiblePanel
              version={version}
              isBase={isBase}
              backgroundColor={backgroundColor}
              textColor={textColor}
            />
          )
        }

        return (
          <LexiconPanel version={version} backgroundColor={backgroundColor} textColor={textColor} />
        )
      }
      default:
        return <div className="w-full h-full" style={{ backgroundColor }}></div>
    }
  }

  if (isDragging) {
    return (
      <div
        ref={setNodeRef}
        css={[
          tw`flex flex-col h-full border rounded bg-gray-200 shadow`,
          isHighlighted ? tw`border-blue-600` : undefined
        ]}
        style={style}
      ></div>
    )
  }

  return (
    <div
      ref={!isOverlay ? setNodeRef : undefined}
      className="panel-rich-text"
      data-panel-id={id}
      css={[
        tw`flex flex-col h-full border rounded shadow`,
        isHighlighted ? tw`border-blue-600` : undefined
      ]}
      style={style}
    >
      <div className="flex items-center p-1pxr rounded-t bg-gray-300">
        <PanelSettingsDropdown panelId={id} sx={tw`shrink-0`} />

        <PanelCategorySelector
          panelId={id}
          placeholder={isLexiconExplanationVersion(version) ? LEXICON_EXPLANATION_VERSION : version}
          sx={tw`w-[calc(100%-64px)] h-32pxr rounded-md hover:bg-[#F4F4F5] font-bold`}
        />

        <Button
          ref={!isOverlay ? setActivatorNodeRef : undefined}
          {...attributes}
          {...listeners}
          type="button"
          variant="ghost"
          size="icon"
          sx={tw`shrink-0 cursor-move`}
        >
          <IconGripVertical size={14} />
        </Button>
      </div>

      {renderPanel()}
    </div>
  )
}

export default Panel
