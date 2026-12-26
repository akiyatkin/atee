const crawler = /bot\b|bot[_\d]|spider|crawler|slurp|chatgpt-user|claude-user|facebookexternalhit|yandeximages|googleother|google-inspectiontool|bingpreview/i

function key(path) {
	const url = new URL(path, 'https://local.invalid')
	return url.pathname.replace(/\/$/, '') + url.search
}

// Build once per Access generation. A missing sitemap must not block the site.
export function sitemapGuard(load, cache) {
	return async (agent, path) => {
		if (!agent || !crawler.test(agent)) return true
		const store = cache()
		const paths = await store.once('paths', async () => {
			try {
				const headings = await load()
				const paths = new Set()
				for (const section of Object.values(headings)) {
					for (const href of Object.keys(section.items)) paths.add(key('/' + href.replace(/^\/+/, '')))
				}
				if (paths.size) return paths
				throw new Error('Empty sitemap')
			} catch (error) {
				console.warn('Sitemap guard unavailable', error?.message)
				setTimeout(() => store.clear('paths'), 60000).unref()
				return null
			}
		})
		if (!paths) return true
		try { return paths.has(key(path)) } catch { return false }
	}
}
