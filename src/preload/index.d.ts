/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  FindBible,
  FindLexicalCodeFromBible,
  FindHymn,
  FindLexicon,
  FindCommentary,
  FindStrongData,
  FindBibleDictionaryEntry,
  FindBibleDictionaryReference,
  ListBibleDictionaryBooks,
  ListBibleDictionaryTopics,
  FindKeywordFromBible,
  FindKeywordFromHymn,
  FindThemeById,
  FindThemeIdAndWord,
  FindHymnNumberAndTitle
} from '@shared/types'

declare global {
  interface Window {
    electron: {
      locale: string
      store: {
        get: (key: string) => any
        set: (key: string, value: any) => void
        delete: (key: string) => void
      }
      menu: {
        showContextMenu: (elementType: string, imageUrl?: string) => void
      }
    }
    context: {
      findBible: FindBible
      listBibleDictionaryTopics: ListBibleDictionaryTopics
      findStrongData: FindStrongData
      findBibleDictionaryEntry: FindBibleDictionaryEntry
      findBibleDictionaryReference: FindBibleDictionaryReference
      listBibleDictionaryBooks: ListBibleDictionaryBooks
      findCommentary: FindCommentary
      findLexicon: FindLexicon
      findHymn: FindHymn
      findKeywordFromBible: FindKeywordFromBible
      findLexicalCodeFromBible: FindLexicalCodeFromBible
      findKeywordFromHymn: FindKeywordFromHymn
      findHymnNumberAndTitle: FindHymnNumberAndTitle
      themeDictionary: import('@shared/types.js').ThemeDictionaryAPI
      findThemeById: FindThemeById
      findThemeIdAndWord: FindThemeIdAndWord
      getAudioFilePath: (fileName: string) => Promise<string>
      getImageFilePath: (fileName: string) => string
      openBibleVerseWindow: () => void
      openLexiconWindow: (keyword?: string) => void
      onUpdateLexicalCode: (callback) => void
      openHymnWindow: () => void
      openHymnSearchWindow: () => void
      showHymnInHymnWindow: (hymnNumber: string) => Promise<void>
      consumePendingHymn: () => Promise<string | null>
      onOpenHymn: (callback: (hymnNumber: string) => void) => void
      openThemeWindow: () => void
    }
  }
}
