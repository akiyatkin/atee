import { readdir, stat } from 'node:fs/promises'
import { posix } from 'node:path'
import { roots } from '@atee/overriding/roots.js'

export async function discover() {
	const rests = new Map()
	const layers = new Set()

	async function visit(dir, restRoot, layerRoot) {
		const entries = await readdir(dir, { withFileTypes: true })
		for (const entry of entries) {
			const name = entry.name
			if (name.startsWith('.') || name === 'node_modules') continue
			if (dir === '.' && (name === 'data' || name === 'cache')) continue
			const file = posix.join(dir, name)
			const directory = entry.isSymbolicLink() ? (await stat(file)).isDirectory() : entry.isDirectory()
			if (directory) {
				await visit(file, posix.join(restRoot, name), posix.join(layerRoot, name))
			} else if (name === 'rest.js' && !rests.has(restRoot)) {
				// Подмена REST следует тому же порядку, что и импорт через /-.
				rests.set(restRoot, { part: restRoot, rest: '/-' + posix.join(restRoot, name) })
			} else if (name === 'layers.json') {
				// Адрес интерфейса сохраняет полное имя пакета, включая scope.
				layers.add(layerRoot)
			}
		}
	}

	for (const { dir, part, name } of roots) await visit(dir, part, name ?? '')
	const longestFirst = (a, b) => b.part.length - a.part.length
	return {
		ROOT_REST: rests.get(''),
		REST_HYPHENS: [...rests.values()].sort(longestFirst),
		CONT_DIRECTS: Array.from(layers, part => ({ part })).sort(longestFirst)
	}
}
