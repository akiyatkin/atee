// Технический REST для агента: диагностика источников.
// Маршрут: /-sources/agent/<action>. Все действия требуют admin-cookie.

import Rest from '@atee/rest'
import rest_admin from '/-controller/rest.admin.js'
import rest_db from '/-db/rest.db.js'
import rest_funcs from '/-rest/rest.funcs.js'

const rest = new Rest()
rest.extra(rest_admin)
rest.extra(rest_db)
rest.extra(rest_funcs)
export default rest

rest.addArgument('source_id', ['mint'])
rest.addArgument('source_nick', ['nicked'])
rest.addArgument('all', ['int'])

rest.addAction('get-status', ['admin'], async view => {
	const db = await view.get('db')
	const recalc = await db.fetch(`
		SELECT date_recalc_start, date_recalc_finish, date_recalc_publicate
		FROM sources_settings
	`) || {}
	const summary = await db.fetch(`
		SELECT
			COUNT(*) AS total,
			COALESCE(SUM(represent_source + 0), 0) AS visible,
			COALESCE(SUM(renovate + 0), 0) AS renovate,
			COALESCE(SUM(master + 0), 0) AS master,
			COALESCE(SUM(load_valid + 0), 0) AS valid,
			COALESCE(SUM(load_valid = 0), 0) AS invalid,
			COALESCE(SUM(date_start IS NOT NULL), 0) AS active,
			COALESCE(SUM(check_error <> ''), 0) AS check_errors,
			COALESCE(SUM(error <> ''), 0) AS load_errors
		FROM sources_sources
	`)
	const problems = await db.all(`
		SELECT
			source_id, source_nick, source_title,
			represent_source + 0 AS visible,
			renovate + 0 AS renovate,
			load_valid + 0 AS valid,
			date_start, date_check, date_load, date_content,
			LEFT(check_error, 500) AS check_error,
			LEFT(error, 500) AS error
		FROM sources_sources
		WHERE date_start IS NOT NULL OR load_valid = 0 OR check_error <> '' OR error <> ''
		ORDER BY source_id
	`)
	for (const key of ['total', 'visible', 'renovate', 'master', 'valid', 'invalid', 'active', 'check_errors', 'load_errors']) {
		summary[key] = Number(summary[key] || 0)
	}
	view.data.now = await db.col('SELECT NOW()')
	view.data.recalc = recalc
	view.data.summary = summary
	view.data.problems = problems
	if (await view.get('all')) {
		view.data.sources = await db.all(`
			SELECT
				source_id, source_nick, source_title, ordain,
				represent_source + 0 AS visible,
				renovate + 0 AS renovate,
				master + 0 AS master,
				load_valid + 0 AS valid,
				date_start, date_check, date_load, date_content, date_mtime,
				LEFT(check_error, 500) AS check_error,
				LEFT(error, 500) AS error
			FROM sources_sources
			ORDER BY ordain, source_id
		`)
	}
	return view.ret()
})

rest.addAction('get-list', ['admin'], async view => {
	const db = await view.get('db')
	view.data.sources = await db.all(`
		SELECT
			source_id, source_nick, source_title, ordain, entity_id,
			represent_source + 0 AS visible,
			renovate + 0 AS renovate,
			master + 0 AS master,
			load_valid + 0 AS valid,
			date_start, date_check, date_load, date_content, date_mtime,
			LEFT(check_error, 500) AS check_error,
			LEFT(error, 500) AS error
		FROM sources_sources
		ORDER BY ordain, source_id
	`)
	return view.ret()
})

rest.addAction('get-source', ['admin'], async view => {
	const db = await view.get('db')
	let source_id = await view.get('source_id')
	const source_nick = await view.get('source_nick')
	if (!source_id && source_nick) {
		source_id = await db.col('SELECT source_id FROM sources_sources WHERE source_nick = :source_nick', {source_nick})
	}
	if (!source_id) return view.err('Укажите source_id или source_nick')
	const source = await db.fetch(`
		SELECT
			source_id, source_nick, source_title, entity_id, ordain,
			represent_source + 0 AS visible,
			represent_sheets + 0 AS represent_sheets,
			represent_cols + 0 AS represent_cols,
			renovate + 0 AS renovate,
			master + 0 AS master,
			load_valid + 0 AS valid,
			date_start, date_check, date_load, date_content, date_mtime,
			duration_check, duration_load,
			check_error, error, msg_check, msg_load, comment, params
		FROM sources_sources
		WHERE source_id = :source_id
	`, {source_id})
	if (!source) return view.err('Источник не найден', 404)
	const sheets = await db.all(`
		SELECT
			sh.sheet_index, sh.sheet_title, sh.key_index,
			sh.represent_sheet + 0 AS represent_sheet,
			COUNT(r.row_index) AS rows_count,
			COUNT(r.key_id) AS rows_with_key
		FROM sources_sheets sh
		LEFT JOIN sources_rows r ON r.source_id = sh.source_id AND r.sheet_index = sh.sheet_index
		WHERE sh.source_id = :source_id
		GROUP BY sh.sheet_index
		ORDER BY sh.sheet_index
	`, {source_id})
	const props = await db.all(`
		SELECT
			p.prop_id, p.prop_nick, p.prop_title, p.type, p.known,
			p.multi + 0 AS multi,
			COUNT(DISTINCT wc.key_id) AS items
		FROM sources_wcells wc
		JOIN sources_props p ON p.prop_id = wc.prop_id
		WHERE wc.source_id = :source_id
		GROUP BY p.prop_id
		ORDER BY items DESC, p.prop_nick
	`, {source_id})
	for (const sheet of sheets) {
		sheet.rows_count = Number(sheet.rows_count || 0)
		sheet.rows_with_key = Number(sheet.rows_with_key || 0)
	}
	for (const prop of props) prop.items = Number(prop.items || 0)
	view.data.source = source
	view.data.sheets = sheets
	view.data.props = props
	return view.ret()
})
