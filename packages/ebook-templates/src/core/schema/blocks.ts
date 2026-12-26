export {
  BLOCK_REGIONS,
  type EbookBlockRegion,
  blockRegionSchema,
  blockFrameSchema,
  type EbookBlockFrame,
  exerciseItemSourceFields,
  flagCodeSchema,
  vocabEntrySchema,
  highlightedTermSchema,
  TRANSLATION_PLACEMENTS,
  type EbookTranslationPlacement,
  BLANK_LABEL_PLACEMENTS,
  type BlankLabelPlacement,
  EXERCISE_PROMPT_PLACEMENTS,
  type ExercisePromptPlacement,
  LINE_BUBBLES,
  type EbookLineBubble,
  EXERCISE_GROUP_MEDIA_PLACEMENTS,
  type ExerciseGroupMediaPlacement,
  BLOCK_FRAME_STYLES,
  type EbookBlockFrameStyle,
  DIAGRAM_LABEL_STYLES,
  type EbookDiagramLabelStyle,
  DIAGRAM_LABEL_TRANSLATIONS,
  type EbookDiagramLabelTranslation,
  PICTURE_SIDES,
  type EbookPictureSide,
} from './blocks/base.ts'
export {
  sectionHeadingBlockSchema,
  pageNoteBlockSchema,
  dividerBlockSchema,
} from './blocks/structure.ts'
export {
  vocabGridBlockSchema,
  vocabStripBlockSchema,
  glossaryBoxBlockSchema,
} from './blocks/vocab.ts'
export {
  dialogueLineSchema,
  dialogueBlockSchema,
  readingPassageParagraphSchema,
  readingPassageBlockSchema,
  grammarBoxBlockSchema,
  EXAMPLE_BOX_VARIANTS,
  type EbookExampleBoxVariant,
  exampleBoxBlockSchema,
} from './blocks/passages.ts'
export {
  cueTableCellLineSchema,
  cueTableRichCellSchema,
  cueTableCellSchema,
  type EbookCueTableCell,
  cueTableCellText,
  CUE_TABLE_LAYOUTS,
  type EbookCueTableLayout,
} from './blocks/cue-table-cells.ts'
export {
  tableColumnGroupSchema,
  tableRowGroupIdSchema,
  tableRowGroupSpans,
  tableRowSubGroupSpans,
} from './blocks/table-groups.ts'
export {
  cueTableBlockSchema,
} from './blocks/cue-table.ts'
export {
  hangeulStrokeRowSchema,
  hangeulStrokeTableBlockSchema,
} from './blocks/hangeul-stroke-table.ts'
export {
  EXERCISE_FILL_BLANK_SIZES,
  type ExerciseFillBlankSize,
  exerciseFillSegmentSchema,
  type ExerciseFillSegment,
  exerciseFillLineSchema,
  type ExerciseFillLine,
  exerciseFillItemSegments,
  isExerciseFillAllGivenItem,
  exerciseFillSegmentAnswerId,
  isExerciseFillContextItem,
  isOpenFillBlank,
} from './blocks/exercise-fill-segments.ts'
export {
  type ExerciseItemGroup,
  exerciseBlockItems,
  exerciseBlockGroups,
  exerciseBlockItemPaths,
  formatEbookPath,
  refineExerciseItemGroups,
} from './blocks/exercise-groups.ts'
export {
  exerciseFillItemSchema,
  hasNonGivenFillTarget,
  hasGivenFillTarget,
  exerciseFillBlockSchema,
} from './blocks/exercise-fill.ts'
export {
  exerciseChoiceOptionSchema,
  exerciseChoiceLineSchema,
  exerciseChoiceItemSchema,
  exerciseChoiceBlockSchema,
} from './blocks/exercise-choice.ts'
export {
  exerciseMatchBlockSchema,
} from './blocks/exercise-match.ts'
export {
  exerciseOrderItemSchema,
  exerciseOrderBlockSchema,
} from './blocks/exercise-order.ts'
export {
  TRANSLATION_SOURCE_LANGUAGE_REGEX,
  translationSourceSchema,
  exerciseWriteBlockSchema,
} from './blocks/exercise-write.ts'
export {
  exerciseTableCellSchema,
  EXERCISE_TABLE_CHECKED,
  type ExerciseTableCell,
  exerciseTableAnswerCells,
  exerciseTableRowSchema,
  exerciseTableBlockSchema,
} from './blocks/exercise-table.ts'
export {
  speakingDrillModelLineSchema,
  speakingDrillSampleLineSchema,
  speakingDrillCuePairSchema,
  SPEAKING_DRILL_VARIANTS,
  type EbookSpeakingDrillKnownVariant,
  speakingDrillBlockSchema,
} from './blocks/speaking-drill.ts'
export {
  artifactCardFieldSchema,
  ARTIFACT_LINE_PLACEMENTS,
  type ArtifactLinePlacement,
  artifactCardLineSchema,
  splitArtifactLines,
  ARTIFACT_CARD_VARIANTS,
  type EbookArtifactCardKnownVariant,
  artifactCardBlockSchema,
} from './blocks/artifact-card.ts'
export {
  illustrationGalleryItemSchema,
  illustrationGalleryBlockSchema,
  illustrationBlockSchema,
  labeledDiagramBlockSchema,
} from './blocks/media.ts'
export {
  chartBlockSchema,
} from './blocks/chart-block.ts'
export {
  customBlockSchema,
} from './blocks/custom-block.ts'
export {
  exerciseSetPartSchema,
  type ExerciseSetPart,
  exerciseSetPartAnswerIds,
  exerciseSetPartAnswerableIds,
  exerciseSetBlockSchema,
} from './blocks/exercise-set.ts'
export {
  ebookBlockSchema,
  type EbookBlock,
  type EbookBlockKind,
  EXERCISE_BLOCK_KINDS,
  type EbookExerciseBlockKind,
  type EbookExerciseBlock,
  type EbookContentBlock,
  type EbookExerciseSetBlock,
  type EbookExerciseSetPartBlock,
  exerciseSetPartBlocks,
  assertNever,
  isExerciseBlock,
  CORE_BLOCK_KINDS,
  isKnownEbookBlockKind,
} from './blocks/union.ts'
