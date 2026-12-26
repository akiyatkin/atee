function remember(store, key, fn) {
	if (store[key]) return store[key].result
	const entry = store[key] = {}
	try {
		const value = entry.result = fn()
		if (value instanceof Promise) {
			value.catch(() => {
				if (store[key] === entry && entry.result === value) delete store[key]
			})
		}
		return value
	} catch (error) {
		if (store[key] === entry) delete store[key]
		throw error
	}
}

class Relate {
	store = Object.create(null)
	konce (fname, kname, fn) {
		return remember(this.store[fname] ??= Object.create(null), kname, fn)
	}
	once (name, fn) {
		return remember(this.store, name, fn)
	}
	get (name) {
		return this.store[name]?.result
	}
	kget (fname, kname) {
		return this.store[fname]?.[kname]?.result
	}
	set (name, val) {
		this.store[name] = { result: val }
	}
	kset (fname, kname, val) {
		const group = this.store[fname] ??= Object.create(null)
		group[kname] = { result: val }
	}
	clear (name) {
		if (name !== undefined) delete this.store[name]
		else this.store = Object.create(null)
	}
	kclear (fname, kname) {
		if (kname === undefined) return this.clear(fname)
		if (this.store[fname]) delete this.store[fname][kname]
	}
}

export default Relate
