export type BuildEnv = 'production' | 'preview' | 'local'

export type BuildMeta = Readonly<{ version: string; env: BuildEnv }>

function envOf(buildEnv: string | undefined): BuildEnv {
  return buildEnv === 'production' || buildEnv === 'preview' ? buildEnv : 'local'
}

function nonEmpty(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

export function resolveBuildMeta(env: Record<string, string | undefined>): BuildMeta {
  const sha = nonEmpty(env.WORKERS_CI_COMMIT_SHA) ?? nonEmpty(env.CF_PAGES_COMMIT_SHA) ?? nonEmpty(env.VERCEL_GIT_COMMIT_SHA)
  const version = sha ? sha.slice(0, 7) : 'dev'
  const branch = nonEmpty(env.WORKERS_CI_BRANCH) ?? nonEmpty(env.CF_PAGES_BRANCH)
  if (branch !== undefined) {
    return { version, env: branch === 'main' ? 'production' : 'preview' }
  }
  return { version, env: envOf(env.VERCEL_ENV) }
}
