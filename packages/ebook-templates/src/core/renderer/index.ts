export { EbookFlagSvg, SUPPORTED_FLAG_CODES, type SupportedFlagCode } from '../blocks/flags.tsx'
export {
  DEFAULT_EBOOK_I18N,
  EBOOK_HOST_MESSAGE_KEYS,
  formatDefaultEbookMessage,
  type EbookAnswerState,
  type EbookAudioPlaybackState,
  type EbookBlockRef,
  type EbookHostMessageKey,
  type EbookMediaMeta,
  type EbookRuntimeHost,
  type EbookSessionContext,
  type EbookUiButtonProps,
  type EbookUiControls,
  type EbookUiInputProps,
  type EbookVocabRef,
} from '../host/runtime-host.ts'
export {
  BookAudioCapsule,
  BookBlankInput,
  BookChoiceButton,
  BookGradeBadge,
  BookImageOptionCard,
  BookInlineResetConfirm,
  BookRevealDisclosure,
  BookVisualLegend,
  parseSampleLines,
  splitOptionBadge,
  type BookAudioCapsuleProps,
  type BookBlankInputProps,
  type BookChoiceButtonProps,
  type BookGradeBadgeProps,
  type BookImageOptionCardProps,
  type BookInlineResetConfirmProps,
  type BookRevealDisclosureProps,
  type BookSampleLine,
  type BookVisualLegendOption,
  type BookVisualLegendProps,
} from '../primitives/index.ts'
export { defineEbookKit, extendEbookKit, type EbookKitInput, type EbookKitOverrides } from '../kit/builder.ts'
export { EbookRenderProvider, defaultOptionalCapabilities, useEbookRenderContext, useHost, useKit, useRenderMode } from '../kit/context.tsx'
export { AsideContinuationProvider, useAsideContinuation, type AsideContinuationState } from '../strategies/aside-context.tsx'
export { lockOnCheckBehavior, retryThenRevealBehavior } from '../strategies/exercise-behavior.ts'
export { createStackedPageLayout, DefaultFrameGroup, groupFrameRuns, type FrameRenderProps } from '../strategies/page-layout.tsx'
export type {
  AudioTriggerRenderProps,
  AudioTriggerStrategy,
  ChartPreparedData,
  ChartRenderProps,
  ChartRenderStrategy,
  ChoiceOptionRenderProps,
  EbookStrategies,
  ExerciseBehaviorStrategy,
  ExerciseQuestionGroupRef,
  FillBodyRenderProps,
  FillInlineFlowOptions,
  FillItemRenderProps,
  FillMaterialEntry,
  PageLayoutProps,
  PageLayoutStrategy,
  QuestionBlockPromptProps,
  QuestionItemFrameProps,
  QuestionPresentationStrategy,
  TextPresentationStrategy,
  VisualOptionCardRenderProps,
  WriteSurfaceRenderProps,
  WriteSurfaceStrategy,
} from '../strategies/contracts.ts'
export type {
  EbookCoreKit,
  EbookCustomBlockRenderProps,
  EbookCustomBlockRenderer,
  EbookIllustrationGalleryItem,
  EbookOptionalCapabilities,
  EbookRenderMode,
  EbookTemplateKit,
  EbookVolumeDefinition,
  EbookVolumeManifest,
  HangeulStrokeRow,
} from '../kit/contract.ts'
export { FALLBACK_READING_MARKER_CLASS, fallbackReadingCoreKit, fallbackReadingKit } from '../kit/reading/index.tsx'
export { EbookChapterRenderer, type EbookChapterRendererProps } from './ebook-chapter-renderer.tsx'
