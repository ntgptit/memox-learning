/**
 * The `./schema` door of the package: the schema of Core, with the custom blocks of every series registered.
 *
 * Pure TypeScript. The registry loads the manifest of every volume at once and a manifest loads the schema door of its series, so the
 * validator and the descriptor of each custom block are in place before the first document is read, with no kit, no component and no
 * stylesheet loaded. Core itself never imports this file: inside the package, a file takes the schema from `core/schema/index.ts`.
 */
import './volumes/registry.ts'

export * from './core/schema/index.ts'
