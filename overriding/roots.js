import { readFileSync, statSync } from 'node:fs'

function readList() {
	let pkg
	try {
		pkg = JSON.parse(readFileSync('package.json', 'utf8').replace(/^\uFEFF/, ''))
	} catch (error) {
		if (error.code === 'ENOENT') return
		throw error
	}
	const list = pkg.overriding
	if (list === undefined) return
	if (!Array.isArray(list) || list.some(name => typeof name !== 'string' ||
		!/^(?:@[\w~-][\w.~-]*(?:\/[\w~-][\w.~-]*)?|[\w~-][\w.~-]*)$/.test(name))) {
		throw new TypeError('package.json: overriding должен быть массивом имён пакетов и @scope')
	}
	return [...new Set(list)]
}

// Явный массив полностью заменяет список по умолчанию, включая пустой массив.
const names = readList() ?? ['@atee']

// У отдельного пакета видимое имя сохраняется в пути /-имя/файл.
export const roots = [{ dir: '.', part: '' }]
for (const name of names) {
	if (!statSync('node_modules/' + name, { throwIfNoEntry: false })?.isDirectory()) continue
	const part = name.startsWith('@') && !name.includes('/') ? '' : name.split('/').pop()
	roots.push({ dir: 'node_modules/' + name, part, name })
}
