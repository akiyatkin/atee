import Rest from "@atee/rest"
import Recalc from "/-sources/Recalc.js"

const rest = new Rest()

import rest_db from '/-db/rest.db.js'
rest.extra(rest_db)


rest.addFunction('checkrecalc', async (view) => { //setaccess нужен, только после индексации
	const db = await view.get('db')
	const source_title = await db.col(`select source_title FROM sources_sources where date_start is not null`)
	if (source_title) return view.err('Дождитесь загрузки '+ source_title)
	if (Recalc.isBusy()) return view.err('Подождите идёт обработка')
})

// REST ждёт сохранения настройки. Пересчёт продолжается в той же очереди.
rest.saveChange = (view, sql, params, prepare) => rest.save(view, db => db.exec(sql, params), prepare)
rest.save = async (view, save, prepare) => {
	const saved = await new Promise((resolve, reject) => {
		Recalc.recalc(async db => {
			resolve(true)
			await prepare?.(db)
		}, true, save).then(resolve, reject)
	})
	if (!saved) view.err(view.data.msg || 'Обработка прервана')
}

export default rest
