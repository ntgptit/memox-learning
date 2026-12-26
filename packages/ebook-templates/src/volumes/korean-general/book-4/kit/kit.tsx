import { extendEbookKit } from '../../../../core/kit/builder.ts'
import type { EbookTemplateKit } from '../../../../core/kit/contract.ts'
import { koreanGeneralSeriesKit } from '../../../../series/korean-general/kit.tsx'
import { discAudio } from './audio.tsx'
import { ExampleBox, ExampleFrame, IllustrationFrame, IllustrationGallery, WordBank } from './boxes.tsx'
import { GrammarBox } from './grammar.tsx'
import { printedPageLayout } from './layout.tsx'
import { ExerciseMatch } from './match.tsx'
import { NoteCallout } from './notes.tsx'
import { ChapterHeader, PageFrame, SectionHeading } from './page.tsx'
import { printedQuestions } from './question.tsx'
import { SpeakingDrill } from './speaking.tsx'
import { CueTable } from './tables.tsx'
import { ReadingPassage } from './text.tsx'
import { VocabGrid } from './vocab.tsx'
import { printedWriteSurface } from './write.tsx'

export const koreanGeneralBook4Kit: EbookTemplateKit = extendEbookKit(koreanGeneralSeriesKit, {
  coreKit: {
    PageFrame,
    ChapterHeader,
    SectionHeading,
    ExampleFrame,
    NoteCallout,
    IllustrationFrame,
    ItemNumber: ({ value }) => <span data-bullet={value === '\u2022' ? '' : undefined} className="b4-item-number">
        {typeof value === 'number' ? (
          <>
            <i>(</i>
            {value}
            <i>)</i>
          </>
        ) : (
          value
        )}
      </span>,
  },
  optionalCapabilities: { CueTable, ExampleBox, ExerciseMatch, GrammarBox, IllustrationGallery, ReadingPassage, SpeakingDrill, VocabGrid, WordBank },
  strategies: {
    pageLayout: printedPageLayout,
    question: printedQuestions,
    writeSurface: printedWriteSurface,
    audioTrigger: discAudio,
    itemPictures: { id: 'korean-general-book-4-pictures', size: 'readable' },
  },
})
