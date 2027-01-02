import fs from "fs/promises"

import nicked from '/-nicked/nicked.js'
import unique from '/-nicked/unique.js'
import words from '/-words/words.js'
import date from '/-words/date.html.js'
import eye from "/-sources/represent.js"
import PerformanceMonitor from "./PerformanceMonitor.js"
import Sources from "/-sources/Sources.js"
import Recalc from "/-sources/Recalc.js"
import Queue from "@atee/recalc"
import rest_recalc from "/-sources/rest.recalc.js"
import Consciousness from "/-sources/Consciousness.js"

import { whereisit } from '/-controller/whereisit.js'
const { FILE_MOD_ROOT, IMPORT_APP_ROOT } = whereisit(import.meta.url)

import Rest from "@atee/rest"
const rest = new Rest()

import rest_admin from '/-controller/rest.admin.js'
rest.extra(rest_admin)

import rest_sources from '/-sources/rest.sources.js'
rest.extra(rest_sources)

import rest_search from "/-dialog/search/rest.search.js" //аргумент query
rest.extra(rest_search)
export default rest

rest.addAction('set-recalc-publicate', ['admin','checkrecalc'], async view => {
	Recalc.publicate().catch(error => console.error('set-recalc-publicate', error))
	return view.ret()
})
// rest.addResponse('set-reset', ['admin'], async view => {	
// 	const db = await view.get('db')

// 	const res = await db.exec(`DROP TABLE IF EXISTS 
// 		${rest_sources.TABLES.join(',')}
// 	`)
	
// 	const src = FILE_MOD_ROOT + '/update.sql'
// 	const sql = await fs.readFile(src).then(buffer => buffer.toString())
// 	const sqls = sql.split(';')
	

// 	await Promise.all(sqls.map((sql,i) => {
// 		sql = sql.trim()
// 		if (!sql) return Promise.resolve()
// 		return db.exec(sql)
// 	}))
	
// 	return view.ret('База обновлена')
// })
rest.addAction('set-reset-start', ['admin'], async (view) => {
	if (!await Recalc.resetStarts()) return view.err('Дождитесь завершения обработки')
	return view.ret('Старты сброшены')
})
rest.addAction('set-recalc', ['admin','checkrecalc'], async view => {
	Recalc.recalc(Sources.recalcAllChanges)
	return view.ret()
})

rest.addAction('set-source-prop', ['admin','checkrecalc'], async view => {
	const source_id = await view.get('source_id#required')
	const propname = await view.get('sourceprop#required')
	const value = await view.get('bit#required')
	const params = {source_id, value}
	if (propname === 'master') {
		await rest_recalc.saveChange(view, 'UPDATE sources_sources SET master = :value WHERE source_id = :source_id',
			params, db => Consciousness.recalcMaster_bySource(db, source_id))
	} else {
		const db = await view.get('db')
		await db.exec('UPDATE sources_sources SET renovate = :value WHERE source_id = :source_id', params)
	}
	view.ans.value = value
	return view.ret()
})


rest.addAction('set-prop-prop', ['admin','checkrecalc'], async view => {
	
	const db = await view.get('db')
	const prop_id = await view.get('prop_id#required') 
	await view.get('propprop#required')
	const value = await view.get('bit#required')
	if (value) {
		const title = await Sources.getSourceTitleByKeyId(db, prop_id)
		if (title) return view.err('Ключевое свойство может быть только с одним значением. Используется в источнике ' + title)
	}
	await rest_recalc.saveChange(view, 'UPDATE sources_props SET multi = :value WHERE prop_id = :prop_id', {prop_id, value}, async db => {
		await Consciousness.recalcMulti_byProp(db, prop_id)
		await Consciousness.recalcTexts_byProp(db, prop_id)
		await Consciousness.recalcMaster(db)
	})
	return view.ret()
})

const prepareSource = source_id => async db => {
	await Sources.prepareSource(db, source_id)
	await Consciousness.recalcMaster(db)
}

rest.addAction('set-sheet-custom-delete', ['admin','checkrecalc'], async view => {
	const source_id = await view.get('source_id#required')
	const sheet_title = await view.get('title#required')
	await rest_recalc.save(view, async db => {
		for (const table of ['sources_custom_sheets','sources_custom_cols']) {
			await db.exec('DELETE FROM ' + table + ' WHERE source_id = :source_id AND sheet_title = :sheet_title', {source_id, sheet_title})
		}
	}, prepareSource(source_id))
	return view.ret()
})


for (const field of ['type', 'scale']) {
	rest.addAction('set-prop-' + field, ['admin','checkrecalc'], async view => {
		const prop_id = await view.get('prop_id#required')
		const value = await view.get(field + '#required')
		if (field === 'type' && value !== 'value') {
			const db = await view.get('db')
			const issource = await db.col('SELECT 1 FROM sources_sources WHERE entity_id = :prop_id', {prop_id})
			const iscol = await db.col('SELECT 1 FROM sources_sheets WHERE entity_id = :prop_id', {prop_id})
			if (iscol || issource) return view.err('Нельзя изменить тип ключевого свойства')
		}

		await rest_recalc.saveChange(view, `UPDATE sources_props SET ${field} = :value WHERE prop_id = :prop_id`, {prop_id, value}, async db => {
			await Consciousness.recalcTexts_byProp(db, prop_id)
			if (field === 'type') await Consciousness.recalcMaster(db)
		})
		view.ans[field] = value
		return view.ret()
	})
}

rest.addAction('set-prop-lettercase', ['admin'], async view => {
	const prop_id = await view.get('prop_id#required')
	const lettercase = await view.get('lettercase#required')
	const title = {
		firstup: 'CONCAT(UPPER(SUBSTRING(va.value_title, 1, 1)), LOWER(SUBSTRING(va.value_title, 2)))',
		lower: 'LOWER(va.value_title)',
		upper: 'UPPER(va.value_title)',
		ignore: 'ce.text'
	}[lettercase]
	await Queue.transaction(async db => {
		await db.exec('UPDATE sources_props SET lettercase = :lettercase WHERE prop_id = :prop_id', {prop_id, lettercase})
		await db.exec(`
			UPDATE sources_cols co JOIN sources_cells ce USING(source_id,sheet_index,col_index)
			JOIN sources_values va ON va.value_id = ce.value_id
			SET va.value_title = ${title}
			WHERE co.prop_id = :prop_id
		`, {prop_id})
	})
	view.ans.lettercase = lettercase
	return view.ret()
})
rest.addAction('set-known', ['admin','checkrecalc'], async view => {
	const prop_id = await view.get('prop_id#required')
	const known = await view.get('known#required')
	await rest_recalc.saveChange(view, 'UPDATE sources_props SET known = :known WHERE prop_id = :prop_id', {prop_id, known})
	view.ans.known = known
	return view.ret()
})
const checkSourcesAll = async (db, visitor) => {
	const list = await Sources.getSources(db)
	// При ошибке записи в очереди не должно оставаться незавершённых проверок.
	for (const source of list) await Sources.check(db, source, visitor)
}
rest.addAction('set-sources-check', ['admin','checkrecalc'], async view => { //setaccess нужен, только после индексации
	const db = await view.get('db')
	Recalc.recalc(async (db) => {
		await checkSourcesAll(db, view.visitor)
	}) //, Sources.recalcIndex индекс не требуется
	
	// Recalc.recalc(async (db) => {
		
	// }, true)
	return view.ret()
})
const loadAll = (force, scheduled = false) => async view => {
	const go = await view.get('go')
	const promise = Recalc.recalc(db => Sources.loadAll(db, view.visitor, force), true)
	if (!go && !scheduled) return view.ret()
	if (await promise === false) return view.err('Обработка прервана')
	await Recalc.publicate()
	if (!go) return view.ret()
	view.headers.Location = encodeURI(go)
	return view.ret('', 301)
}
rest.addAction('set-sources-renovate', ['admin','checkrecalc'], loadAll(false))
rest.addAction('set-sources-load', ['admin','checkrecalc'], loadAll(true))
rest.addFunction('set-scheduled-renovate', ['checkrecalc'], loadAll(false, true))
rest.addAction('set-source-ordain', ['admin','checkrecalc'], async view => {
	const next_id = await view.get('next_id')
	const id = await view.get('id')
	await rest_recalc.save(view, async db => {
		let ordain
		if (!next_id) ordain = await db.col('SELECT max(ordain) FROM sources_sources') + 1
		if (next_id) ordain = await db.col('SELECT ordain FROM sources_sources WHERE source_id = :next_id', {next_id}) - 1
		if (ordain < 0) ordain = 0
		await db.exec(`
			UPDATE sources_sources
			SET ordain = :ordain
			WHERE source_id = :id
		`, {ordain, id})
		await Sources.reorderSources(db)
	})
	return view.ret()
})
// rest.addAction('set-entity-ordain', ['admin','checkrecalc'], async view => {
// 	const next_id = await view.get('next_id')
// 	const id = await view.get('id')
// 	const db = await view.get('db')

// 	let ordain
// 	if (!next_id) ordain = await db.col('SELECT max(ordain) FROM sources_entities') + 1
// 	if (next_id) ordain = await db.col('SELECT ordain FROM sources_entities WHERE entity_id = :next_id', {next_id}) - 1
// 	if (ordain < 0) ordain = 0
// 	await db.exec(`
// 		UPDATE sources_entities 
// 		SET ordain = :ordain 
// 		WHERE entity_id = :id
// 	`, {ordain, id})

// 	await Sources.reorderEntities(db)	
// 	//await Consequences порядок сущностей никак не влияет на выдачу data или сразу влияет если сортируется
// 	return view.ret()
// })
rest.addAction('set-prop-synonym-create', ['admin','checkrecalc'], async view => {
	const db = await view.get('db')
	const col_title = await view.get('col_title#required')
	const col_nick = nicked(col_title)
	const prop_id = await view.get('prop_id#required')
	if (!col_nick) return view.err('Укажите корректное имя')
	const synonym = await db.col(`
		SELECT pr.prop_title
		FROM sources_synonyms sy, sources_props pr
		WHERE sy.col_nick = :col_nick
		and sy.prop_id = pr.prop_id
	`, {col_nick})
	if (synonym) return view.err('Такой синоним уже указан у свойства ' + synonym)

	await rest_recalc.saveChange(view, `
		INSERT INTO sources_synonyms (col_nick, col_title, prop_id)
		VALUES (:col_nick, :col_title, :prop_id)
	`, {col_nick, col_title, prop_id}, async db => {
		await Consciousness.recalcEntitiesPropId(db)
		await Consciousness.recalcMulti_byProp(db, prop_id)
		await Consciousness.recalcTexts_byProp(db, prop_id)
		await Consciousness.recalcKeyIndex(db)
		await Consciousness.insertItems(db)
		await Consciousness.recalcMaster(db)
	})
	return view.ret()
})
rest.addAction('set-prop-synonym-delete', ['admin','checkrecalc'], async view => {
	const col_nick = await view.get('col_nick#required')
	const prop_id = await view.get('prop_id#required')
	if (!col_nick) return view.err('Укажите корректное имя')

	await rest_recalc.saveChange(view, `DELETE FROM sources_synonyms WHERE prop_id = :prop_id and col_nick = :col_nick`, {prop_id, col_nick}, async db => {
		await Consciousness.recalcEntitiesPropId(db)
		await Consciousness.recalcMulti_byProp(db, prop_id)
		await Consciousness.recalcTexts_byProp(db, prop_id)
		await Consciousness.recalcKeyIndex(db)
		await Consciousness.insertItems(db)
		await Consciousness.recalcMaster(db)
	})
	return view.ret()
})
rest.addAction('set-prop-ordain', ['admin','checkrecalc'], async view => {
	const next_id = await view.get('next_id')
	const id = await view.get('id')
	await rest_recalc.save(view, async db => {
		let ordain
		if (!next_id) ordain = await db.col('SELECT max(ordain) FROM sources_props') + 1
		if (next_id) ordain = await db.col('SELECT ordain FROM sources_props WHERE prop_id = :next_id', {next_id}) - 1
		if (ordain < 0) ordain = 0
		await db.exec(`
			UPDATE sources_props
			SET ordain = :ordain
			WHERE prop_id = :id
		`, {ordain, id})
		await Sources.reorderProps(db)
	})
	return view.ret()
})
rest.addAction('set-reset-values', ['admin','checkrecalc'], async (view) => {
	const ok = await Recalc.recalc(async db => {
		// ALTER выполняется только после фиксации очистки и до следующей загрузки.
		await db.exec('ALTER TABLE sources_values AUTO_INCREMENT = 1')
		await checkSourcesAll(db, view.visitor)
	}, true, async tx => {
		await ImpExp.import(tx, {
			sources_appears: [], sources_cells: [], sources_cols: [], sources_rows: [],
			sources_sheets: [], sources_items: [], sources_values: []
		})
		await tx.exec(`
			UPDATE sources_sources SET date_check = NULL, date_content = NULL, date_load = NULL,
				date_mtime = NULL, date_msource = NULL, date_mrest = NULL
		`)
	})
	if (!ok) return view.err('Обработка прервана')
	Recalc.publicate().catch(error => console.error('set-reset-values', error))
	return view.ret('Данные очищены')
})

for (const action of ['set-source-renovate', 'set-source-load']) {
	rest.addAction(action, ['admin','checkrecalc'], async view => {
		const db = await view.get('db')
		const source = await Sources.getSource(db, await view.get('source_id#required'))
		if (source.date_start) return view.err('Загрузка уже запущена!')
		const force = action === 'set-source-load'
		if (!force || !source.date_check) await Sources.check(db, source, view.visitor)
		if (!force && !source.need) return view.ret(source.check_error || source.status)
		Recalc.recalc(db => Sources.load(db, source, view.visitor), true)
		return view.ret()
	})
}

rest.addAction('set-comment', ['admin'], async view => {
	const db = await view.get('db')
	const comment = await view.get('comment')
	view.ans.comment = 'Обновлено'
	await db.exec(`
		INSERT INTO sources_settings (comment) VALUES (:comment)
		ON DUPLICATE KEY UPDATE 
		comment = VALUES(comment)
	`, {comment})
	return view.ret()
})
rest.addAction('set-prop-comment', ['admin'], async view => {
	const db = await view.get('db')
	const prop_id = await view.get('prop_id#required')
	const comment = await view.get('comment')
	view.ans.comment = comment || 'Написать'
	await db.exec(`
		UPDATE sources_props
		SET comment = :comment
		WHERE prop_id = :prop_id
	`, {comment, prop_id})
	return view.ret()
})


rest.addAction('set-source-comment', ['admin'], async view => {
	const db = await view.get('db')
	const source_id = await view.get('source_id#required')
	const comment = await view.get('comment')
	await Sources.setSource(db, `comment = :comment`, {source_id, comment})
	return view.ret()
})
rest.addAction('set-source-params', ['admin'], async view => {
	const db = await view.get('db')
	const source_id = await view.get('source_id#required')
	const comment = await view.get('comment')
	await Sources.setSource(db, `params = :comment`, {source_id, comment})
	return view.ret()
})



rest.addAction('set-entity-comment', ['admin'], async view => {
	const db = await view.get('db')
	const entity_id = await view.get('entity_id#required')
	const comment = await view.get('comment')
	await db.exec(`
		UPDATE sources_entities
		SET comment = :comment
		WHERE entity_id = :entity_id
	`, {comment, entity_id})
	return view.ret()
})
rest.addAction('set-source-check', ['admin','checkrecalc'], async view => {
	const db = await view.get('db')
	const source_id = await view.get('source_id#required')
	const source = await Sources.getSource(db, source_id)
	const ans = await Sources.check(db, source, view.visitor)
	
	// let news
	// if (source.date_load) news = source.date_mtime > source.date_load ? 'могут быть изменения, требуется загрузка' : 'изменений нет, загрузка не требуется'
	// else news = 'необходимо загрузить данные'
	return view.ret(`<p>${source.error || source.status}<p><i>${ans?.msg || ''}</i>`)
})

rest.addAction('set-source-exam', ['admin'], async view => {
	const db = await view.get('db')
	const source_id = await view.get('source_id#required')
	const date = await view.get('date')

	if (!date) {
		await db.exec(`
			UPDATE sources_sources
			SET date_exam = null
			WHERE source_id = :source_id
		`, {source_id})
	} else {
		await db.exec(`
			UPDATE sources_sources
			SET date_exam = FROM_UNIXTIME(:date)
			WHERE source_id = :source_id
		`, {date, source_id})
	}
	return view.ret()
})

rest.addAction('set-source-clear', ['admin','checkrecalc'], async view => {
	const source_id = await view.get('source_id#required')
	await rest_recalc.save(view, async db => {
		for (const table of ['sources_cells','sources_cols','sources_rows','sources_sheets']) {
			await db.exec('DELETE FROM ' + table + ' WHERE source_id = :source_id', {source_id})
		}
		await db.exec(`
			UPDATE sources_sources SET date_check = NULL, date_content = NULL, date_load = NULL, date_mtime = NULL
			WHERE source_id = :source_id
		`, {source_id})
	}, async db => {
		await Sources.check(db, await Sources.getSource(db, source_id), view.visitor)
		await Consciousness.insertItems(db)
		await Consciousness.recalcMaster(db)
	})
	return view.ret('Данные из источника удалены')
})
rest.addAction('set-prop-delete', ['admin','checkrecalc'], async view => {
	const prop_id = await view.get('prop_id#required')
	await rest_recalc.save(view, async db => {
		const title = await Sources.getSourceTitleByKeyId(db, prop_id)
		if (title) return view.err('Свойство указано ключевым у источника ' + title)
		if (await db.col('SELECT 1 FROM sources_wtexts WHERE prop_id = :prop_id OR entity_id = :prop_id LIMIT 1', {prop_id})
			|| await db.col('SELECT 1 FROM sources_witems WHERE entity_id = :prop_id LIMIT 1', {prop_id})) {
			return view.err('Сначала скройте свойство и опубликуйте изменения')
		}
		await db.exec('DELETE FROM sources_props WHERE prop_id = :prop_id', {prop_id})
	}, Sources.recalcAllChangesWithoutRowSearch)
	return view.ret()
})

rest.addAction('set-source-delete', ['admin','checkrecalc'], async view => {
	const source_id = await view.get('source_id#required')
	await Queue.transaction(async db => {
		const source = await Sources.getSource(db, source_id)
		if (!source) return view.err('Источник не найден')
		if (source.date_start) return view.err('Нельзя удалить, когда идёт загрузка')
		// Каскадное удаление не должно менять опубликованный индекс Shop.
		if (source.represent_source && source.date_load || await db.col(
			'SELECT 1 FROM sources_wcells WHERE source_id = :source_id LIMIT 1', {source_id}
		)) return view.err('Сначала скройте источник и опубликуйте изменения')
		await db.exec('DELETE FROM sources_sources WHERE source_id = :source_id', {source_id})
		await Consciousness.insertItems(db)
		await Consciousness.recalcMaster(db)
	})
	return view.ret('Источник удалён')
})

rest.addAction('set-source-entity-reset', ['admin','checkrecalc'], async view => {
	const source_id = await view.get('source_id#required')
	await rest_recalc.saveChange(view, `
		UPDATE sources_sources
		SET entity_id = null
		WHERE source_id = :source_id
	`, {source_id}, async db => {
		await Consciousness.recalcEntitiesPropId(db)
		await Consciousness.recalcKeyIndex(db)
		await Consciousness.insertItems(db)
		await Consciousness.recalcMaster(db)
	})
	view.data.entity_id = "не определено"
	return view.ret()
})
rest.addAction('set-sheet-entity-reset', ['admin','checkrecalc'], async view => {
	const source_id = await view.get('source_id#required')
	const sheet_title = await view.get('sheet_title#required')

	await rest_recalc.saveChange(view, `
		UPDATE sources_custom_sheets
		SET entity_id = null
		WHERE source_id = :source_id and sheet_title = :sheet_title
	`, {source_id, sheet_title}, async db => {
		await Consciousness.recalcEntitiesPropId(db)
		await Consciousness.recalcKeyIndex(db)
		await Consciousness.insertItems(db)
		await Consciousness.recalcMaster(db)
	})
	return view.ret()
})

rest.addAction('set-sheet-title', ['admin','checkrecalc'], async view => { //Показывается кнопка если есть непривязанные настройки
	const db = await view.get('db')
	const source_id = await view.get('source_id#required')
	const sheet_title = await view.get('sheet_title#required')
	const title = await view.get('title#required')
	if (!title) return view.err('Укажите имя')
	if (title == sheet_title) return view.err('Укажите новое имя')
	const old = await db.col(`
		SELECT 1
		FROM sources_custom_sheets
		WHERE source_id = :source_id and sheet_title = :title
	`, {source_id, title})
	if (old) return view.err('Для указанного имени уже есть настройки, сначало удалите их')
	await rest_recalc.saveChange(view, `
		UPDATE sources_custom_sheets
		SET sheet_title = :title
		WHERE source_id = :source_id and sheet_title = :sheet_title
	`, {source_id, title, sheet_title}, Sources.recalcAllChangesWithoutRowSearch)
	return view.ret()
})
rest.addAction('set-sheet-entity', ['admin','checkrecalc'], async view => {
	const source_id = await view.get('source_id#required')
	const entity_id = await view.get('entity_id#required')
	const sheet_title = await view.get('sheet_title#required')
	await rest_recalc.saveChange(view, `
		INSERT INTO sources_custom_sheets (source_id, sheet_title, entity_id)
		VALUES (:source_id, :sheet_title, :entity_id)
		ON DUPLICATE KEY UPDATE entity_id = VALUES(entity_id)
	`, {entity_id, source_id, sheet_title}, prepareSource(source_id))
	return view.ret()
})
rest.addAction('set-source-entity', ['admin','checkrecalc'], async view => {
	const source_id = await view.get('source_id#required')
	const entity_id = await view.get('entity_id#required')
	const db = await view.get('db')
	await rest_recalc.saveChange(view, `
		UPDATE sources_sources
		SET entity_id = :entity_id
		WHERE source_id = :source_id
	`, {entity_id, source_id}, prepareSource(source_id))
	const entity = await Sources.getProp(db, entity_id)
	view.data.entity_id = entity.prop_title
	return view.ret()
})


rest.addAction('set-col-prop-create', ['admin','checkrecalc'], async view => {
	const db = await view.get('db')
	const source_id = await view.get('source_id#required')
	const sheet_index = await view.get('sheet_index#required')
	const col_index = await view.get('col_index#required')
	const sheet = await Sources.getSheetByIndex(db, source_id, sheet_index)
	if (!sheet) return view.err('Лист не найден')

	const prop_title = await view.get('query')
	const prop_nick = nicked(prop_title)
	if (!prop_nick) return view.err('Требуется название')

	const col = await Sources.getColByIndex(db, source_id, sheet.sheet_title, col_index)
	if (!col) return view.err('Колонка не найдена')

	const type = await view.get('type')	|| 'text'
	await rest_recalc.save(view, async db => {
		col.prop_id = view.ans.prop_id = await Sources.createProp(db, prop_title, type)
		if (!col.prop_id) return view.err('Не бывает таких длинных единиц измерений ' + prop_title)
		await db.exec(`
			INSERT INTO sources_custom_cols (source_id, sheet_title, col_title, prop_id)
			VALUES (:source_id, :sheet_title, :col_title, :prop_id)
			ON DUPLICATE KEY UPDATE prop_id = VALUES(prop_id), noprop = null
		`, col)
	}, prepareSource(source_id))
	view.ans.value = prop_title
	return view.ret()
})
rest.addAction('set-col-prop', ['admin','checkrecalc'], async view => {
	const db = await view.get('db')
	const source_id = await view.get('source_id#required')
	const sheet_index = await view.get('sheet_index#required')
	const col_index = await view.get('col_index#required')
	const sheet = await Sources.getSheetByIndex(db, source_id, sheet_index)
	if (!sheet) return view.err('Лист не найден')
	const col = await Sources.getColByIndex(db, source_id, sheet.sheet_title, col_index)
	if (!col) return view.err('Колонка не найдена')
	col.prop_id = await view.get('prop_id#required')
	const prop = await Sources.getProp(db, col.prop_id)
	await rest_recalc.save(view, async db => {
		if (prop.prop_nick == col.col_nick) {
			if (col.represent_custom_col == null) {
				await db.exec(`
					DELETE FROM sources_custom_cols
					WHERE source_id = :source_id
					and col_title = :col_title
					and sheet_title = :sheet_title
				`, col)
			} else {
				await db.exec(`
					INSERT INTO sources_custom_cols (source_id, sheet_title, col_title, prop_id)
					VALUES (:source_id, :sheet_title, :col_title, null)
					ON DUPLICATE KEY UPDATE prop_id = null, noprop = null
				`, col)
			}
		} else {
			await db.exec(`
				INSERT INTO sources_custom_cols (source_id, sheet_title, col_title, prop_id)
				VALUES (:source_id, :sheet_title, :col_title, :prop_id)
				ON DUPLICATE KEY UPDATE prop_id = VALUES(prop_id), noprop = null
			`, col)
		}
	}, prepareSource(source_id))
	view.ans.value = prop.prop_title
	return view.ret()
})
rest.addAction('set-col-prop-reset', ['admin','checkrecalc'], async view => {
	const db = await view.get('db')
	const source_id = await view.get('source_id#required')
	const sheet_index = await view.get('sheet_index#required')
	const col_index = await view.get('col_index#required')
	const sheet = await Sources.getSheetByIndex(db, source_id, sheet_index)
	if (!sheet) return view.err('Лист не найден')
	const col = await Sources.getColByIndex(db, source_id, sheet.sheet_title, col_index)
	if (!col) return view.err('Колонка не найдена')
	await rest_recalc.saveChange(view, `
		INSERT INTO sources_custom_cols (source_id, sheet_title, col_title, prop_id, noprop)
		VALUES (:source_id, :sheet_title, :col_title, null, b'1')
		ON DUPLICATE KEY UPDATE prop_id = null, noprop = b'1'
	`, col, prepareSource(source_id))
	view.ans.value = 'сброшено'
	return view.ret()
})
rest.addAction('set-prop-create', ['admin','checkrecalc'], async view => {
	const title = await view.get('query') || await view.get('title')
	if (!nicked(title)) return view.err('Требуется название')
	await rest_recalc.save(view, async db => {
		view.ans.prop_id = await Sources.createProp(db, title)
		if (!view.ans.prop_id) return view.err('Не бывает таких длинных единиц измерений ' + title)
	}, Sources.recalcAllChangesWithoutRowSearch)
	return view.ret()
})


rest.addAction('set-source-title', ['admin','checkrecalc'], async view => {

	const db = await view.get('db')
	const title = await view.get('title')
	const source_id = await view.get('source_id#required')
	const source_title = title.replace(/\.js$/, '')
	const source_nick = nicked(source_title)

	await db.exec(`
		UPDATE sources_sources
   		SET source_title = :source_title, source_nick = :source_nick
   		WHERE source_id = :source_id
	`, {source_id, source_title, source_nick})
	
	const source = await Sources.getSource(db, source_id)
	await Sources.check(db, source, view.visitor)

	return view.ret()
})

rest.addAction('set-value-title', ['admin'], async view => {
	const db = await view.get('db')
	const value_id = await view.get('value_id#required')
	const value_title = await view.get('title')
	const value_nick = nicked(value_title)

	const value = await Sources.getValueById(db, value_id)
	if (value.value_nick != value_nick) return view.err('Изменить можно только регистр')

	view.data.title = value_title
	await db.exec(`
		UPDATE sources_values
   		SET 
   			value_title = :value_title
   		WHERE value_id = :value_id
	`, {value_id, value_title})

	Recalc.recalc(async (db) => { //Должна появится метка что требуется публикация		

		// await Consciousness.recalcEntitiesPropId(db)
		// await Consciousness.recalcMulti(db)
		// await Consciousness.recalcTexts(db)
		// await Consciousness.recalcKeyIndex(db)
		// await Consciousness.insertItems(db)

		// await Consciousness.recalcRepresentSheet(db)
		// await Consciousness.recalcRepresentCol(db)
		// await Consciousness.recalcMaster(db)
		return
		
		// await Consciousness.recalcWinner(db)

		// await Consciousness.recalcAppear(db)
		// await Consciousness.recalcRowSearch(db)
		// await Consciousness.recalcItemSearch(db)
	})
	
	return view.ret()
})
rest.addAction('set-prop-title', ['admin'], async view => {

	const db = await view.get('db')
	const prop_id = await view.get('prop_id#required')
	const prop_title = await view.get('title')
	const prop_nick = nicked(prop_title)
	const prop = await Sources.getProp(db, prop_id)
	if (prop.prop_nick != prop_nick) return view.err('Изменить можно только регистр')

	const {name, unit} = Sources.getNameUnit(prop_title)
	if (unit.lenght > 10) return view.err('Не бывает таких длинных единиц измерений ' + unit)
	await rest_recalc.saveChange(view, `
		UPDATE sources_props
		SET
			prop_title = :prop_title,
			name = :name,
			unit = :unit
		WHERE prop_id = :prop_id
	`, {prop_id, prop_title, name, unit})
	return view.ret()
})

rest.addAction('set-source-add', ['admin','checkrecalc'], async view => {

	const db = await view.get('db')
	const title = await view.get('title')
	const source_title = title.replace(/\.js$/, '')
	const source_nick = nicked(source_title)

	const source_id = view.ans.source_id = await Queue.transaction(async tx => {
		const id = await tx.insertId(`
			INSERT INTO sources_sources (source_title, source_nick)
			VALUES (:source_title, :source_nick)
			ON DUPLICATE KEY UPDATE source_title = VALUES(source_title), source_id = LAST_INSERT_ID(source_id)
		`, {source_title, source_nick})
		await Sources.reorderSources(tx)
		return id
	})

	const source = await Sources.getSource(db, source_id)

	await Sources.check(db, source, view.visitor)

	return view.ret()
})



import ImpExp from "/-sources/ImpExp.js"
rest.addAction('set-import', ['admin','checkrecalc'], async view => {
	const {sources_settings, ...tables} = await ImpExp.read(view, rest_sources.exporttables)
	await rest_recalc.save(view, async db => {
		await ImpExp.import(db, tables)
		// Даты подготовки и публикации принадлежат текущей базе.
		await db.exec('UPDATE sources_settings SET comment = :comment', {comment: sources_settings[0]?.comment ?? ''})
	}, Sources.recalcAllChanges)
	return view.ret()
})
