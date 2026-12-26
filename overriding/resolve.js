import { realpathSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { isAbsolute } from 'node:path'
import { pathToFileURL } from 'node:url'
import { roots } from './roots.js'

const projectRequire = createRequire(pathToFileURL(process.cwd() + '/'))
const resolved = new Map()

function isFile(path) {
	return statSync(path, { throwIfNoEntry: false })?.isFile()
}

function find(path, candidates) {
	if (path.startsWith('/-')) {
		const relative = path.slice(2)
		let first
		for (const { dir, part } of roots) {
			if (part && !relative.startsWith(part + '/')) continue
			const file = dir + '/' + (part ? relative.slice(part.length + 1) : relative)
			const exists = isFile(file)
			if (candidates) candidates.push({ file, exists })
			if (!exists) continue
			if (!candidates) return file
			first ??= file
		}
		return first
	}
	const direct = path.slice(1)
	if (isFile(direct)) return direct
	if (!direct) return
	const file = projectRequire.resolve(direct)
	if (isAbsolute(file) && isFile(file)) return file
}

// На входе путь от корня сайта без query и фрагмента. HTTP и ESM используют один кеш.
export function resolveFile(path) {
	const cached = resolved.get(path)
	if (cached) return cached
	const file = find(path)
	if (!file) return
	const src = realpathSync.native(file)
	const result = { src, url: pathToFileURL(src).href }
	if (!/^\/-?(data|cache)\//i.test(path) && /\.(?:[cm]?js|json)$/.test(path) && resolved.size < 4096) {
		resolved.set(path, result)
	}
	return result
}

export function inspectOverride(path) {
	if (!path.startsWith('/-')) throw new TypeError('Expected /- path')
	const candidates = []
	const selected = find(path, candidates)
	const cached = resolved.get(path)?.src
	return { candidates, selected: cached ?? (selected && realpathSync.native(selected)), cached: !!cached }
}
