export type LogEnv = 'production' | 'preview' | 'local'

export type LogSource = Readonly<{ env: LogEnv; automated: boolean; run?: string }>

const MAX_RUN_LENGTH = 120

function envOf(buildEnv: string | undefined): LogEnv {
  return buildEnv === 'production' || buildEnv === 'preview' ? buildEnv : 'local'
}

export function readLogSource(input: { buildEnv: string | undefined; webdriver: boolean; e2eBuild: boolean; run: unknown }): LogSource {
  const env = envOf(input.buildEnv)
  const automated = input.webdriver || input.e2eBuild
  const run = input.run
  if (!automated || typeof run !== 'string' || run.length === 0 || run.length > MAX_RUN_LENGTH) return { env, automated }
  return { env, automated, run }
}

export function currentLogSource(): LogSource {
  return readLogSource({
    buildEnv: __APP_ENV__,
    webdriver: navigator.webdriver === true,
    e2eBuild: import.meta.env.VITE_E2E === '1',
    run: (globalThis as { __STUDYBLOOM_LOG_RUN__?: unknown }).__STUDYBLOOM_LOG_RUN__,
  })
}
