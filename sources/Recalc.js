import Recalc from '@atee/recalc'
import Access from '/-controller/Access.js'
import Sources from '/-sources/Sources.js'

let failed = false
const Publication = {
	addPublicate: Recalc.addPublicate,
	isBusy: Recalc.isBusy,
	status: () => ({...Recalc.status(), failed})
}

Publication.getDates = db => db.fetch(`
	SELECT UNIX_TIMESTAMP(date_recalc_start) date_recalc_start,
		UNIX_TIMESTAMP(date_recalc_finish) date_recalc_finish,
		UNIX_TIMESTAMP(date_recalc_publicate) date_recalc_publicate
	FROM sources_settings
`).then(dates => dates || {})

const interrupted = db => db.col('SELECT 1 FROM sources_sources WHERE date_start IS NOT NULL LIMIT 1')
const begin = (db, publish) => db.exec(`
	INSERT INTO sources_settings (date_recalc_finish, date_recalc_publicate)
	VALUES (NULL, ${publish ? 'NULL' : 'NOW()'})
	ON DUPLICATE KEY UPDATE date_recalc_start=NOW(), date_recalc_finish=NULL
		${publish ? ', date_recalc_publicate=NULL' : ''}
`)
const prepared = db => db.exec('UPDATE sources_settings SET date_recalc_finish=NOW()')
const published = tx => tx.exec('UPDATE sources_settings SET date_recalc_publicate=NOW()')

// Сброс освобождает книги. Прерванную подготовку всё равно потребуется завершить.
const reset = db => db.withTransaction(async tx => {
	if (await interrupted(tx)) await begin(tx, true)
	await Sources.resetStarts(tx)
	return true
})
Publication.resetStarts = () => Recalc.isBusy() ? false : Recalc.run(reset)

const defer = () => Recalc.deferredPublicate(Publication.publicate)
Publication.recalc = (change, publish = false, save) => Recalc.run(async db => {
	const dates = await Publication.getDates(db)
	// Настройка и долг подготовки фиксируются вместе. При откате остаётся прежний таймер.
	if (save) await db.withTransaction(async tx => {
		await begin(tx, publish)
		await save(tx)
	})
	else await begin(db, publish)
	if (publish) Recalc.cancel()
	await change(db)
	// Частичная правка не исправляет последствия предыдущего сбоя.
	if (!dates.date_recalc_start || dates.date_recalc_finish || change === Sources.recalcAllChanges) await prepared(db)
	if (publish) defer()
	else Access.setAccessTime()
	return true
}).catch(error => {
	console.error('Sources.recalc', error.stack || error.msg || error)
	return false
})

const prepare = async (db, reload, all) => {
	await begin(db, true)
	if (await reload(db, all) === false) throw Error('Подготовка не завершена')
	await prepared(db)
}

const publicate = async prepare => {
	try {
		const result = await Recalc.publicate(prepare, published)
		if (result) failed = false
		return result
	} catch (error) {
		failed = true
		throw error
	}
}

Publication.publicate = () => publicate(async db => {
	if (await interrupted(db)) throw Error('Есть незавершённая загрузка')
	const dates = await Publication.getDates(db)
	if (dates.date_recalc_start && !dates.date_recalc_finish) {
		await prepare(db, Sources.reloadInterrupted, true)
	} else {
		await db.exec('INSERT INTO sources_settings (date_recalc_publicate) VALUES (NULL) ON DUPLICATE KEY UPDATE date_recalc_publicate=NULL')
	}
})

const describeError = error => {
	const message = String(error?.message || error || '')
	const code = error?.code && !message.includes(error.code) ? error.code + ': ' : ''
	return (code + message).slice(0, 2000)
}

const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;'
})[char])

Publication.checkShutdown = async (reload, notify) => {
	let recovering = false
	const report = async (title, error) => {
		console.log('Sources', title)
		const detail = error ? describeError(error) : ''
		try {
			await notify?.(title, title + '<br>' + new Date().toISOString() + (detail ? '<br>' + escapeHtml(detail) : ''))
		} catch {
			console.error('Sources: ошибка уведомления')
		}
	}
	try {
		await publicate(async db => {
			const dates = await Publication.getDates(db)
			const all = Boolean(dates.date_recalc_start && !dates.date_recalc_finish)
			if (!all && !await interrupted(db)) {
				if (dates.date_recalc_start && !dates.date_recalc_publicate) defer()
				return false
			}
			if (!reload) {
				await reset(db)
				return false
			}
			recovering = true
			await report('Обработка источников прервана, начинается восстановление')
			await prepare(db, reload, all)
		})
		if (recovering) await report('Публикация восстановлена')
		return true
	} catch (error) {
		console.error('Sources.checkShutdown', error)
		if (reload) await report('Ошибка восстановления публикации', error)
		return false
	}
}

export default Publication
