/** Removes files from the CDN's cache, so an unpublished file stops being served at once instead of when its cache entry expires. */
export interface CdnPurger {
  /** False when no purge credential is set. */
  readonly configured: boolean
  /** "not_configured" when there is no purge credential: the CDN's cache lifetime is then the only delay. */
  purge(urls: string[]): Promise<'purged' | 'not_configured'>
}

export const noCdnPurger: CdnPurger = { configured: false, purge: () => Promise.resolve('not_configured') }

/** Cloudflare's purge-by-URL API. */
export function createCloudflarePurger(options: { zoneId: string; apiToken: string; fetch: typeof fetch }): CdnPurger {
  return {
    configured: true,
    async purge(urls) {
      const response = await options.fetch(`https://api.cloudflare.com/client/v4/zones/${options.zoneId}/purge_cache`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${options.apiToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ files: urls }),
      })
      if (!response.ok) throw new Error(`CDN purge failed with ${response.status}`)
      return 'purged'
    },
  }
}
