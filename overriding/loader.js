import { pathToFileURL } from 'node:url'
import { resolveFile } from './resolve.js'

export function resolve(specifier, context, nextResolve) {
	// Синхронный хук также вызывается для require. Оставляем его обычное разрешение.
	if (!specifier.startsWith('/') || context.conditions?.includes?.('require') || context.conditions?.has?.('require')) {
		return nextResolve(specifier, context)
	}
	const end = specifier.search(/[?#]/)
	const path = end < 0 ? specifier : specifier.slice(0, end)
	const suffix = end < 0 ? '' : specifier.slice(end)
	const file = resolveFile(path)
	const url = file ? file.url : pathToFileURL(path.slice(1)).href
	return nextResolve(url + suffix, context)
}
