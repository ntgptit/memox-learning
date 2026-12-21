/**
 * Development runs (the local merge gate) cover the phone project and the light theme only, on every core.
 * A full run (CI, or E2E_FULL=1 before a release) adds the desktop project and the dark theme.
 */
export const FULL_RUN = process.env.CI !== undefined || process.env.E2E_FULL === '1'
