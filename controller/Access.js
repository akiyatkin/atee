import fs from 'fs/promises'
import config from '@atee/config'

import times from '/-controller/times.js'
import Relate from '/-controller/Relate.js'
import deepFreeze from '/-controller/deepFreeze.js'

const CONF = await config('controller')

const Access = {
	isAdmin: (cookie) => {
		try {
			const { access:PASS } = CONF
			if (cookie === PASS) return true
			let pass = cookie.match('(^|;)?-controller=([^;]*)(;|$)')
			if (!pass) return false
			pass = decodeURIComponent(pass[2])
			return pass === PASS
		} catch (e) {
			return false
		}
	},
	setAccessTime: () => {
		times.ACCESS_TIME = Date.now()
		Access.mapate = new Map()
		console.log('new access time', Date())
		for (const wrap of [Access.poke, Access.wait, Access.blink]) {
			for (const read of wrap.list) {
				for (const key in read.storage) clearTimeout(read.storage[key].timer)
				read.storage = Object.create(null)
			}
		}
	},
	getAccessTime: () => times.ACCESS_TIME,
	getUpdateTime: () => times.UPDATE_TIME,

	mapate: new Map(),
	relate: (obj) => {
		if (Access.mapate.has(obj)) return Access.mapate.get(obj)
		const res = new Relate()
		Access.mapate.set(obj, res)
		return res
	},
	mapup: new Map(),
	relup: (obj, fn) => {
		if (Access.mapup.has(obj)) return Access.mapup.get(obj)
		const res = new Relate()
		Access.mapup.set(obj, res)
		return res
	},

	
	// cache: fn => { //depricated (relate ^)
	// 	fn.store = {}
	// 	return (...args) => {
	// 		const hash = JSON.stringify(args)
	// 		const store = fn.store[hash] || {}
	// 		fn.store[hash] = store
	// 		if (store.executed) {
	// 			if (store.executed >= Access.getAccessTime()) return store.result
	// 		}
	// 		store.executed = Date.now()
	// 		store.result = fn(...args)
	// 		return store.result
	// 	}
	// },
	mcache: (src, fn, check = false) => { //update cache, проверяющий дату изменений если с последнего был access
		fn.store = {}
		return (...args) => {
			args.push(src)
			const hash = JSON.stringify(args)
			const store = fn.store[hash] || {}
			fn.store[hash] = store
			
			
			if (!check && store.executed && store.executed >= Access.getAccessTime()) return store.result
			if (store.promise) return store.promise

			store.promise = new Promise(async resolve => {
				const { mtime } = await fs.stat(src)
				//if (store.executed >= mtime) {
				if (store.executed >= new Date(mtime).getTime()) {
					store.executed = Access.getAccessTime()
				} else {
					store.executed = Date.now()
					store.result = await fn(...args)
				}
				resolve(store.result)
				delete store.promise
			})
			return store.promise
		}
	}
}

// Срок хранения отсчитывается от последнего обращения.
function timedCache(name, ttl) {
	const wrap = func => {
		const read = (...args) => {
			if (CONF.checkpoke) {
				for (const arg of args) {
					if (arg !== null && typeof arg === 'object' && arg.toString === Object.prototype.toString) {
						console.log('Access.' + name, 'нет своего toString()', arg)
					}
				}
			}
			const storage = read.storage
			const key = args.join(':')
			let entry = storage[key]
			if (!entry) {
				const value = func(...args)
				const cache = name === 'poke' || CONF.checkpoke ? deepFreeze(value) : value
				if (storage !== read.storage) return cache
				entry = storage[key] = { cache }
				if (cache instanceof Promise) cache.catch(() => {
					if (storage[key] !== entry) return
					clearTimeout(entry.timer)
					delete storage[key]
				})
			}
			clearTimeout(entry.timer)
			entry.timer = setTimeout(() => { delete storage[key] }, ttl)
			return entry.cache
		}
		read.storage = Object.create(null)
		wrap.list.push(read)
		return read
	}
	wrap.list = []
	return wrap
}

Access.blink = timedCache('blink', 10_000)
Access.poke = timedCache('poke', 3_600_000)
Access.wait = timedCache('wait', 86_400_000)

export default Access
