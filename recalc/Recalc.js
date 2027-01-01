import Db from '/-db/Db.js'
import Access from '/-controller/Access.js'

const Recalc = {}
const handlers = []
const afterPublication = []
let tail = Promise.resolve()
let timer
let scheduled = 0
let active = 0
let started = 0
let finished = 0
let revision = 0

Recalc.isBusy = () => active > 0
Recalc.status = () => ({busy: active > 0, started, finished, revision, scheduled})
Recalc.duringWork = async callback => {
	if (!active) started = Date.now()
	active++
	try {
		return await callback()
	} finally {
		if (!--active) {
			finished = Date.now()
			revision++
		}
	}
}

// Блокировка и все запросы писателя используют одно соединение.
const exclusive = async callback => {
	const db = await new Db().connect()
	return db.withConnection(async locked => {
		const name = "CONCAT('recalc:', DATABASE())"
		if (await locked.col('SELECT GET_LOCK('+name+',10)') !== 1) throw Error('Пересчёт уже выполняется')
		try {
			return await callback(locked)
		} finally {
			try {
				await locked.col('SELECT RELEASE_LOCK('+name+')')
			} catch {
				locked.pool.destroy()
			}
		}
	})
}

Recalc.run = callback => Recalc.duringWork(() => {
	const job = tail.then(() => exclusive(callback))
	tail = job.catch(() => {})
	return job
})

const write = async (db, callback) => {
	try {
		return await db.withTransaction(tx => {
			// Не смешивать кеш запросов транзакции с кешем витрины.
			tx.toString = () => 'Recalc.transaction'
			return callback(tx)
		})
	} finally {
		Access.setAccessTime()
	}
}

Recalc.transaction = callback => Recalc.run(db => write(db, callback))

// Короткие изменения тоже должны обновлять открытые панели администратора.
Recalc.recalc = () => {
	if (!active) finished = started = Date.now()
	revision++
}

Recalc.addPublicate = func => handlers.push(func)
Recalc.afterPublicate = func => afterPublication.push(func)
Recalc.cancel = () => {
	clearTimeout(timer)
	timer = undefined
	scheduled = 0
}
Recalc.deferredPublicate = callback => {
	Recalc.cancel()
	const delay = 30 * 60 * 1000
	scheduled = Date.now() + delay
	const pending = setTimeout(async () => {
		// Пока писатель в очереди, он может отменить или перенести эту публикацию.
		await tail
		if (timer !== pending) return
		timer = undefined
		scheduled = 0
		callback().catch(error => console.error('Recalc.publicate', error))
	}, delay)
	timer = pending
}

// Подготовка и публикация идут под одной блокировкой, транзакция охватывает только публикацию.
Recalc.publicate = (prepare, finish) => Recalc.run(async db => {
	if (await prepare?.(db) === false) return false
	Recalc.cancel()
	if (!handlers.length) throw Error('Не зарегистрированы обработчики публикации')
	await write(db, async tx => {
		for (const func of handlers) {
			if (await func(tx) === false) throw Error('Обработчик публикации вернул false')
		}
		await finish?.(tx)
	})
	// COMMIT уже состоялся. Ошибка обслуживания не означает откат публикации.
	for (const func of afterPublication) {
		try { await func(db) }
		catch (error) { console.error('Recalc.afterPublicate', error) }
	}
	return true
})

export default Recalc
