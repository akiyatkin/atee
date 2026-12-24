import Access from "/-controller/Access.js"
import Db from "/-db/Db.js"
const Recalc = {}
//funchange могут различаться, выполняются сразу. Нужны чтобы интерфейс иллюстрировал изменения, но вот публикация и индексация уже необязательна и откладывается
Recalc.checkShutdown = async (funchange) => {
	console.log('Recalc.checkShutdown')
	const db = await new Db().connect()

	const dates = await Recalc.getDates(db)
	//Если были действия с источниками, надо чтобы даже если сервер падал, запустилась публикация
	if (!dates.date_recalc_finish && !dates.date_recalc_publicate) {
		await Recalc.recalc(funchange, true) //и опубликовать
	} else if (!dates.date_recalc_finish) {
		await Recalc.recalc(funchange) //только пересчитать
	} else if (!dates.date_recalc_publicate) {
		Recalc.deferredPublicate(db)
	}
	//db.release()
}


Recalc.getDates = async (db) => {
	const dates = await db.fetch(`
		SELECT 
			UNIX_TIMESTAMP(date_recalc_start) as date_recalc_start, 
			UNIX_TIMESTAMP(date_recalc_finish) as date_recalc_finish,
			UNIX_TIMESTAMP(date_recalc_publicate) as date_recalc_publicate 
		FROM sources_settings
	`) || {}
	return dates
}


Recalc.deferredPublicate = (db) => {
	console.log('deferredPublicate')
	clearTimeout(Recalc.deferredPublicate.timer)
	Recalc.deferredPublicate.timer = setTimeout(() => Recalc.publicate(db), 1000 * 60 * 30)
}

Recalc.pub_funcs = []
Recalc.addPublicate = (funcindex) => {
	Recalc.pub_funcs.push(funcindex)
}
Recalc.reset = async (db) => {
	clearTimeout(Recalc.deferredPublicate.timer)
	await db.exec(`
		INSERT INTO sources_settings (date_recalc_start, date_recalc_finish, date_recalc_publicate) VALUES (now(), now(), now())
		ON DUPLICATE KEY UPDATE 
		date_recalc_start = VALUES(date_recalc_start),
		date_recalc_finish = VALUES(date_recalc_finish),
		date_recalc_publicate = VALUES(date_recalc_publicate)
	`)
}
Recalc.publicate = async (db) => {
	clearTimeout(Recalc.deferredPublicate.timer)
	await db.exec(`
		INSERT INTO sources_settings (date_recalc_publicate) VALUES (now())
		ON DUPLICATE KEY UPDATE 
		date_recalc_publicate = VALUES(date_recalc_publicate)
	`) //Если после этого будет date_recalc_publicate = null то индексировать надо заного
	for (const func of Recalc.pub_funcs) {
		await func(db)
	}
	
	Access.setAccessTime()
}
// Recalc.recalcAccess = async (db, funchange, publicate_required) => {
// 	await Recalc.recalc(funchange, publicate_required)
// 	Access.setAccessTime()
// }
Recalc.recalc = async (funchange, publicate_required) => {	
	const db = await new Db().connect()
	const dates = await Recalc.getDates(db)
	if (publicate_required) clearTimeout(Recalc.deferredPublicate.timer)
	if (dates.date_recalc_finish)	{
		if (publicate_required) {
			await db.exec(`
				INSERT INTO sources_settings (date_recalc_start, date_recalc_finish, date_recalc_publicate) VALUES (now(), null, null)
				ON DUPLICATE KEY UPDATE 
				date_recalc_start = VALUES(date_recalc_start),
				date_recalc_finish = VALUES(date_recalc_finish),
				date_recalc_publicate = VALUES(date_recalc_publicate)
			`)
		} else {
			await db.exec(`
				INSERT INTO sources_settings (date_recalc_start, date_recalc_finish) VALUES (now(), null)
				ON DUPLICATE KEY UPDATE 
				date_recalc_start = VALUES(date_recalc_start),
				date_recalc_finish = VALUES(date_recalc_finish)
			`)
		}
	} else {
		console.log('Наложение Recalc.recalc')
	}
	
	const d = new Date()
	Recalc.recalc.counter++
	try {
		await Promise.all([funchange?.(db), new Promise(resolve => setTimeout(resolve, 1000))])
	} catch (e) {
		// Ошибки отдельных книг уже обработаны. Общий сбой не должен запускать публикацию.
		console.error(e)
		return false
	} finally {
		Recalc.recalc.counter--
	}
	console.log('Recalc.end', Date.now() - d)

	if (!Recalc.recalc.counter)	await db.exec(`
		INSERT INTO sources_settings (date_recalc_finish) VALUES (now())
		ON DUPLICATE KEY UPDATE 
		date_recalc_finish = VALUES(date_recalc_finish)
	`)
	
	if (publicate_required) {
		Recalc.deferredPublicate(db)
	} else {		
		//Нужно при публикации сбрасывать? а если это работа с группами?
		Access.setAccessTime() //Когда это не нужно? оставил коммент - но там и пересчёт не требуется
	}
	//db.release()
}
Recalc.recalc.counter = 0
export default Recalc