import type { EbookVolumeDefinition, EbookVolumeManifest } from '../core/kit/contract.ts'
import { koreanGeneralBook1Manifest } from './korean-general/book-1/manifest.ts'
import { koreanGeneralBook2Manifest } from './korean-general/book-2/manifest.ts'
import { koreanGeneralBook3Manifest } from './korean-general/book-3/manifest.ts'
import { koreanGeneralBook4Manifest } from './korean-general/book-4/manifest.ts'
import { koreanGeneralBook5Manifest } from './korean-general/book-5/manifest.ts'
import { koreanGeneralBook6Manifest } from './korean-general/book-6/manifest.ts'
import { kgiuAdvancedManifest } from './korean-grammar-in-use/advanced/manifest.ts'
import { kgiuBeginnerManifest } from './korean-grammar-in-use/beginner/manifest.ts'
import { kgiuIntermediateManifest } from './korean-grammar-in-use/intermediate/manifest.ts'
import { sejong1Manifest } from './sejong/1/manifest.ts'
import { topikRecipeManifest } from './topik/topik-2-recipe/manifest.ts'

export interface EbookVolumeRegistryEntry {
  manifest: EbookVolumeManifest
  load: () => Promise<EbookVolumeDefinition>
}

const VOLUME_REGISTRY: ReadonlyMap<string, EbookVolumeRegistryEntry> = new Map(
  [
    {
      manifest: koreanGeneralBook1Manifest,
      load: async () => (await import('./korean-general/book-1/index.ts')).koreanGeneralBook1Volume,
    },
    {
      manifest: koreanGeneralBook2Manifest,
      load: async () => (await import('./korean-general/book-2/index.ts')).koreanGeneralBook2Volume,
    },
    {
      manifest: koreanGeneralBook3Manifest,
      load: async () => (await import('./korean-general/book-3/index.ts')).koreanGeneralBook3Volume,
    },
    {
      manifest: koreanGeneralBook4Manifest,
      load: async () => (await import('./korean-general/book-4/index.ts')).koreanGeneralBook4Volume,
    },
    {
      manifest: koreanGeneralBook5Manifest,
      load: async () => (await import('./korean-general/book-5/index.ts')).koreanGeneralBook5Volume,
    },
    {
      manifest: koreanGeneralBook6Manifest,
      load: async () => (await import('./korean-general/book-6/index.ts')).koreanGeneralBook6Volume,
    },
    {
      manifest: topikRecipeManifest,
      load: async () => (await import('./topik/topik-2-recipe/index.ts')).topikRecipeVolume,
    },
    {
      manifest: kgiuBeginnerManifest,
      load: async () => (await import('./korean-grammar-in-use/beginner/index.ts')).kgiuBeginnerVolume,
    },
    {
      manifest: kgiuIntermediateManifest,
      load: async () => (await import('./korean-grammar-in-use/intermediate/index.ts')).kgiuIntermediateVolume,
    },
    {
      manifest: kgiuAdvancedManifest,
      load: async () => (await import('./korean-grammar-in-use/advanced/index.ts')).kgiuAdvancedVolume,
    },
    {
      manifest: sejong1Manifest,
      load: async () => (await import('./sejong/1/index.ts')).sejong1Volume,
    },
  ].map((entry) => [entry.manifest.templateKey, entry] as const),
)

export function listRegisteredVolumes(): readonly EbookVolumeManifest[] {
  return [...VOLUME_REGISTRY.values()].map((entry) => entry.manifest)
}

export function getVolumeManifest(templateKey: string): EbookVolumeManifest | undefined {
  return VOLUME_REGISTRY.get(templateKey)?.manifest
}

export async function loadVolumeDefinition(templateKey: string): Promise<EbookVolumeDefinition | null> {
  const entry = VOLUME_REGISTRY.get(templateKey)
  if (!entry) return null
  return entry.load()
}
