import { discover } from './discover.js'
import controller from '/-controller/rest.js'
import { readStreamAndClose, file, filesw, readJSON } from './files.js'
import { ReadStream } from 'node:fs'
import { resolveFile } from '@atee/overriding/resolve.js'

import Theme from '/-controller/Theme.js'

import config from '@atee/config'
import nodepath from 'node:path'

const conf = await config('controller')

const { ROOT_REST, REST_HYPHENS, CONT_DIRECTS } = await discover()

export const loadJSON = (src, visitor) => {
	return load(src, visitor, 'json')
}
export const loadTEXT = (src, visitor) => {
	return load(src, visitor, 'txt')
}

const load = (src, visitor, ext) => { //ext формат требуемых данных
	const store = visitor.relate(load)
	const name = src + ':' + ext
	return store.once(name, async () => {
		const route = await router(src)
		if (!route.rest) {
			console.log('router no rest')
			throw { status: 404 } //Исключение потому что это не статус не из обработчика, а само отстуствие обработчика
		}

		const r = typeof(route.rest) == 'function' ? route.rest(route.query, route.get, visitor) : route.rest.req(route.query, route.get, visitor)
		const reans = await r
		if (!reans.status) reans.status = 200
		if (!reans.ext) reans.ext = ext
		if (reans.data instanceof ReadStream) {
			const text = await readStreamAndClose(reans.data).catch(e => {
				console.log('router load', e)
				throw { status: 404 }
			})
			// const text = await readTextStream(reans.data).catch(e => {
			//     //if (typeof reans.data.destroy === 'function') reans.data.destroy()
			//     console.log('router load', e)
			//     throw { status: 404 }
			// })
			if (ext == 'json') {
				try {
					reans.data = JSON.parse(text)
					return reans
				} catch (e) {
					console.log('router json parse', e)
					throw { status: 500 }
				}
			} else {
				reans.data = text
				return reans
			}
			
		} else {
			return reans
		}
	})
}

export const readTextStream = stream => {
	return new Promise((resolve, reject) => {
		let data = ''
		const cleanup = () => {
            stream.removeAllListeners()
            if (typeof stream.destroy === 'function') stream.destroy()
        }
		stream.on('readable', () => {
			const d = stream.read()
			if (d === null) return
			data += d
		})
		stream.on('error', (err) => {
			cleanup()
			reject(err)
		})
		stream.on('end', () => {
			cleanup()
			resolve(data)
		})
	})
}


const getSrcName = (str) => {
	const i = str.lastIndexOf(nodepath.sep)
	const name = ~i ? str.slice(i + 1) : ''
	return ~i && !name ? '' : name
}
const getExt = (str) => {
	const c1 = str.lastIndexOf('/')
	const c2 = str.lastIndexOf('\\')
	const c = Math.max(c1, c2)
	const i = str.lastIndexOf('.')
	if (c > i) return ''
	return ~i ? str.slice(i + 1).toLowerCase() : ''
}

const explode = (sep, str) => {
	if (!str) return []
	const i = str.indexOf(sep)
	return ~i ? [str.slice(0, i), str.slice(i + 1)] : [str]
}
const userpathparse = (search) => {
	//У request всегда есть ведущий /слэш	
	search = search.slice(1)
	//try { search = decodeURI(search) } catch { }
	let [path = '', params = ''] = explode('?', search)
	try {
		path = decodeURIComponent(path)
	} catch {
	}
	const get = Theme.parse(params, '&')
	const secure = !!~path.indexOf('/.') || path[0] == '.'
	return {secure, path, get}
}
// Точное имя контроллера открывает его интерфейс, даже если у пакета есть index.js.
const interfaces = new Set(CONT_DIRECTS.map(v => v.part))
function webresolve(path) {
	if (!path.startsWith('-') && interfaces.has(path)) return
	try {
		return resolveFile('/' + path)?.src
	} catch {
		// Как и прежде, при неудачном поиске файла проверяем REST и Layers.
		return
	}
}

export const router = async (search, pathCache) => {

	//У search всегда есть ведущий /слэш
	//if (search.indexOf('/-') === 0) search = search.slice(1)
	let { secure, path, get} = userpathparse(search)
	let query = false
	let restroot = ''
	let root = ''
	let rest = false
	let cont = false
	
	let src
	if (pathCache?.has(path)) {
		src = pathCache.get(path)
	} else {
		src = webresolve(path)
		pathCache?.set(path, src)
	}
	const name = src ? getSrcName(src) : ''

	if (src && name) { //найден файл
		const ext = getExt(src)
		if (~conf['403']['indexOf'].indexOf(name)) secure = true
		if (conf['403']['search'].some(pattern => ~('/'+name).search(pattern))) secure = true
		if ((conf['403']['folders'] || []).some(folder => ~src.indexOf(nodepath.sep + folder + nodepath.sep))) secure = true

		if (ext == 'json') { //json файлы возвращаются объектом, //с хранением в оперативной памяти
			rest = async () => {
				const data = await readJSON(src)
				return { data, ext }
			}
		} else { //файлы передаются стримом
			if (search == '/-controller/sw.js') rest = filesw(src, ext)
			else rest = file(src, ext)
		}
		const query = ''
		return {
			search, secure, get, path, ext,
			rest, query, restroot,
			cont, root
		}
	}

	//}
	const ext = getExt(path)

	if (path[0] == '-') { //Обязательный rest и без контроллера
		for (const v of REST_HYPHENS) {
			if (path.indexOf(v.part) === 1 || !v.part) {
				if (	
						(path == '-' + v.part)  //-params = params
						|| path[v.part.length + 1] == '/' || !v.part //-params-list != params, -params/list = params
				) { 
					rest = await import(v.rest).then(r => r.default || r.rest)
					restroot = v.part
					query = path.slice(v.part.length + (v.part ? 2 : 1)) //Отрезаем - и последний /
					break;
				}
			}
		}


	} else {

		if (ext && ROOT_REST) {
			rest = await import(ROOT_REST.rest).then(r => r.default || r.rest)
			query = path
		}

		if (!rest) {
			for (const v of CONT_DIRECTS) {
				if (path.indexOf(v.part) === 0) {
					if (path.length == v.part.length || path[v.part.length] == '/' || !v.part.length) {
						cont = true
						root = v.part
						path = path.slice(root.length + (root ? 1 : 0))
						break;
					}
				}

			}
		}
	}

	return {
		search, secure, get, path, ext,
		rest, query, restroot,
		cont, root
	}
}
