// Технический REST для агента: диагностика групп, фильтров и заполненности свойств.
// Маршрут: /-shop/agent/<action>. Все действия требуют admin-cookie.

import Rest from '@atee/rest'
import rest_admin from '/-controller/rest.admin.js'
import rest_db from '/-db/rest.db.js'
import rest_funcs from '/-rest/rest.funcs.js'

const rest = new Rest()
rest.extra(rest_admin)
rest.extra(rest_db)
rest.extra(rest_funcs)
export default rest

rest.addArgument('group_nick', ['nicked'])
rest.addArgument('prop_nick', ['nicked'])

const getGroup = async (db, group_nick) => db.fetch(`
	SELECT
		group_id, parent_id, group_nick, group_title, group_name, ordain,
		self_filters + 0 AS self_filters,
		self_cards + 0 AS self_cards,
		description, image_src, blockquote
	FROM shop_groups
	WHERE group_nick = :group_nick
`, {group_nick})

const getChain = async (db, group_id) => db.all(`
	WITH RECURSIVE tree AS (
		SELECT group_id, parent_id, group_nick, group_title, self_filters + 0 AS self_filters, self_cards + 0 AS self_cards, 0 AS depth
		FROM shop_groups
		WHERE group_id = :group_id
		UNION ALL
		SELECT g.group_id, g.parent_id, g.group_nick, g.group_title, g.self_filters + 0, g.self_cards + 0, t.depth + 1
		FROM shop_groups g
		JOIN tree t ON g.group_id = t.parent_id
	)
	SELECT group_id, parent_id, group_nick, group_title, self_filters, self_cards, depth
	FROM tree
	ORDER BY depth DESC
`, {group_id})

const getFilterRows = async (db, group_id) => db.all(`
	SELECT
		f.group_id, g.group_nick, f.prop_nick, f.ordain,
		p.prop_id, p.prop_title, p.type, p.known, p.multi + 0 AS multi,
		sp.filter_tpl, sp.singlechoice + 0 AS singlechoice
	FROM shop_filters f
	JOIN shop_groups g ON g.group_id = f.group_id
	LEFT JOIN sources_props p ON p.prop_nick = f.prop_nick
	LEFT JOIN shop_props sp ON sp.prop_nick = f.prop_nick
	WHERE f.group_id = :group_id
	ORDER BY f.ordain, f.prop_nick
`, {group_id})

const getEffectiveFilters = async (db, group_id) => {
	const chain = await getChain(db, group_id)
	let effective = null
	for (let i = chain.length - 1; i >= 0; i--) {
		if (Number(chain[i].self_filters)) {
			effective = chain[i]
			break
		}
	}
	const filters = effective ? await getFilterRows(db, effective.group_id) : []
	return {chain, effective_group: effective, filters}
}

const isFilterable = prop => ['value', 'number'].includes(prop.type) && ['more', 'column', 'secondary'].includes(prop.known)

rest.addAction('get-group-summary', ['admin'], async view => {
	const db = await view.get('db')
	const group_nick = await view.get('group_nick')
	if (!group_nick) return view.err('Укажите group_nick')
	const group = await getGroup(db, group_nick)
	if (!group) return view.err('Группа не найдена', 404)
	const {chain, effective_group, filters} = await getEffectiveFilters(db, group.group_id)
	const samples = await db.all(`
		SELECT s.sample_id, sp.prop_nick, sp.spec, sv.value_nick, sv.number
		FROM shop_samples s
		LEFT JOIN shop_sampleprops sp ON sp.sample_id = s.sample_id
		LEFT JOIN shop_samplevalues sv ON sv.sample_id = s.sample_id AND sv.prop_nick = sp.prop_nick
		WHERE s.group_id = :group_id
		ORDER BY s.sample_id, sp.prop_nick, sv.value_nick
	`, {group_id: group.group_id})
	const children = await db.all(`
		SELECT group_id, group_nick, group_title, ordain, self_filters + 0 AS self_filters, self_cards + 0 AS self_cards
		FROM shop_groups
		WHERE parent_id = :group_id
		ORDER BY ordain, group_id
	`, {group_id: group.group_id})
	const counts = await db.fetch(`
		SELECT
			(SELECT COUNT(*) FROM shop_itemgroups WHERE group_id = :group_id) AS items,
			(SELECT COUNT(*) FROM shop_allitemgroups WHERE group_id = :group_id) AS all_items
	`, {group_id: group.group_id})
	const brands = await db.all(`
		SELECT v.value_title AS brend, v.value_nick, COUNT(DISTINCT a.key_id) AS items
		FROM shop_itemgroups a
		JOIN sources_props p ON p.prop_nick = 'brend'
		JOIN sources_wvalues wv ON wv.entity_id = 1 AND wv.key_id = a.key_id AND wv.prop_id = p.prop_id
		JOIN sources_values v ON v.value_id = wv.value_id
		WHERE a.group_id = :group_id
		GROUP BY v.value_id
		ORDER BY items DESC, v.value_title
	`, {group_id: group.group_id})
	view.data.group = group
	view.data.path = chain
	view.data.filters = {
		effective_group: effective_group || null,
		effective: filters,
		own: await getFilterRows(db, group.group_id)
	}
	view.data.samples = samples
	view.data.children = children
	view.data.counts = {
		items: Number(counts?.items || 0),
		all_items: Number(counts?.all_items || 0)
	}
	view.data.brands = brands.map(b => ({...b, items: Number(b.items || 0)}))
	return view.ret()
})

rest.addAction('get-group-filters', ['admin'], async view => {
	const db = await view.get('db')
	const group_nick = await view.get('group_nick')
	if (!group_nick) return view.err('Укажите group_nick')
	const group = await getGroup(db, group_nick)
	if (!group) return view.err('Группа не найдена', 404)
	const {chain, effective_group, filters} = await getEffectiveFilters(db, group.group_id)
	const prop_nick = await view.get('prop_nick')
	let props
	if (prop_nick) {
		const prop = await db.fetch(`
			SELECT p.prop_id, p.prop_nick, p.prop_title, p.type, p.known, p.multi + 0 AS multi,
				sp.filter_tpl, sp.singlechoice + 0 AS singlechoice
			FROM sources_props p
			LEFT JOIN shop_props sp ON sp.prop_nick = p.prop_nick
			WHERE p.prop_nick = :prop_nick
		`, {prop_nick})
		if (!prop) return view.err('Свойство не найдено', 404)
		props = [{...prop, ordain: null, in_effective_filters: filters.some(f => f.prop_nick === prop_nick)}]
	} else {
		props = filters.map(f => ({...f, in_effective_filters: true}))
	}
	const result = []
	for (const prop of props) {
		const item = {
			prop_id: prop.prop_id,
			prop_nick: prop.prop_nick,
			prop_title: prop.prop_title,
			type: prop.type,
			known: prop.known,
			multi: Number(prop.multi || 0),
			filter_tpl: prop.filter_tpl ?? null,
			singlechoice: Number(prop.singlechoice || 0),
			ordain: prop.ordain ?? null,
			in_effective_filters: !!prop.in_effective_filters,
			filterable: isFilterable(prop)
		}
		if (prop.type === 'value' && prop.prop_id) {
			const agg = await db.fetch(`
				SELECT COUNT(DISTINCT wv.key_id) AS items
				FROM shop_itemgroups ig
				JOIN sources_wvalues wv ON wv.entity_id = 1 AND wv.key_id = ig.key_id AND wv.prop_id = :prop_id
				WHERE ig.group_id = :group_id
			`, {prop_id: prop.prop_id, group_id: group.group_id})
			item.items = Number(agg?.items || 0)
			const values = await db.all(`
				SELECT v.value_title, v.value_nick, COUNT(DISTINCT wv.key_id) AS items
				FROM shop_itemgroups ig
				JOIN sources_wvalues wv ON wv.entity_id = 1 AND wv.key_id = ig.key_id AND wv.prop_id = :prop_id
				JOIN sources_values v ON v.value_id = wv.value_id
				WHERE ig.group_id = :group_id
				GROUP BY v.value_id
				ORDER BY items DESC, v.value_title
			`, {prop_id: prop.prop_id, group_id: group.group_id})
			item.values = values.map(v => ({...v, items: Number(v.items || 0)}))
			item.values_count = values.length
		} else if (prop.type === 'number' && prop.prop_id) {
			const agg = await db.fetch(`
				SELECT COUNT(DISTINCT wn.key_id) AS items, MIN(wn.number) AS min, MAX(wn.number) AS max
				FROM shop_itemgroups ig
				JOIN sources_wnumbers wn ON wn.entity_id = 1 AND wn.key_id = ig.key_id AND wn.prop_id = :prop_id
				WHERE ig.group_id = :group_id
			`, {prop_id: prop.prop_id, group_id: group.group_id})
			item.items = Number(agg?.items || 0)
			item.min = agg?.min == null ? null : Number(agg.min)
			item.max = agg?.max == null ? null : Number(agg.max)
		} else if (prop.type === 'text') {
			item.note = 'Свойство типа text не может быть фильтром'
		}
		result.push(item)
	}
	view.data.group = group
	view.data.effective_group = effective_group || null
	view.data.effective = filters.map(f => f.prop_nick)
	view.data.props = result
	return view.ret()
})

rest.addAction('get-props-coverage', ['admin'], async view => {
	const db = await view.get('db')
	const group_nick = await view.get('group_nick')
	if (!group_nick) return view.err('Укажите group_nick')
	const group = await getGroup(db, group_nick)
	if (!group) return view.err('Группа не найдена', 404)
	const total = Number(await db.col('SELECT COUNT(*) FROM shop_itemgroups WHERE group_id = :group_id', {group_id: group.group_id}) || 0)
	const dbCols = `
		p.prop_id, p.prop_nick, p.prop_title, p.type, p.known, p.multi + 0 AS multi,
		sp.filter_tpl, sp.singlechoice + 0 AS singlechoice
	`
	const values = await db.all(`
		SELECT ${dbCols}, COUNT(DISTINCT wv.key_id) AS items,
			GROUP_CONCAT(DISTINCT s.source_nick ORDER BY s.source_nick) AS sources
		FROM shop_itemgroups ig
		JOIN sources_wvalues wv ON wv.entity_id = 1 AND wv.key_id = ig.key_id
		JOIN sources_props p ON p.prop_id = wv.prop_id
		LEFT JOIN sources_wcells wc ON wc.entity_id = wv.entity_id AND wc.key_id = wv.key_id AND wc.prop_id = wv.prop_id
		LEFT JOIN sources_sources s ON s.source_id = wc.source_id
		LEFT JOIN shop_props sp ON sp.prop_nick = p.prop_nick
		WHERE ig.group_id = :group_id
		GROUP BY p.prop_id
		ORDER BY items DESC, p.prop_nick
	`, {group_id: group.group_id})
	const texts = await db.all(`
		SELECT ${dbCols}, COUNT(DISTINCT wt.key_id) AS items,
			GROUP_CONCAT(DISTINCT s.source_nick ORDER BY s.source_nick) AS sources
		FROM shop_itemgroups ig
		JOIN sources_wtexts wt ON wt.entity_id = 1 AND wt.key_id = ig.key_id
		JOIN sources_props p ON p.prop_id = wt.prop_id
		LEFT JOIN sources_wcells wc ON wc.entity_id = wt.entity_id AND wc.key_id = wt.key_id AND wc.prop_id = wt.prop_id
		LEFT JOIN sources_sources s ON s.source_id = wc.source_id
		LEFT JOIN shop_props sp ON sp.prop_nick = p.prop_nick
		WHERE ig.group_id = :group_id
		GROUP BY p.prop_id
		ORDER BY items DESC, p.prop_nick
	`, {group_id: group.group_id})
	const numbers = await db.all(`
		SELECT ${dbCols}, COUNT(DISTINCT wn.key_id) AS items,
			MIN(wn.number) AS min, MAX(wn.number) AS max,
			GROUP_CONCAT(DISTINCT s.source_nick ORDER BY s.source_nick) AS sources
		FROM shop_itemgroups ig
		JOIN sources_wnumbers wn ON wn.entity_id = 1 AND wn.key_id = ig.key_id
		JOIN sources_props p ON p.prop_id = wn.prop_id
		LEFT JOIN sources_wcells wc ON wc.entity_id = wn.entity_id AND wc.key_id = wn.key_id AND wc.prop_id = wn.prop_id
		LEFT JOIN sources_sources s ON s.source_id = wc.source_id
		LEFT JOIN shop_props sp ON sp.prop_nick = p.prop_nick
		WHERE ig.group_id = :group_id
		GROUP BY p.prop_id
		ORDER BY items DESC, p.prop_nick
	`, {group_id: group.group_id})
	const normalize = arr => arr.map(p => ({
		prop_id: p.prop_id,
		prop_nick: p.prop_nick,
		prop_title: p.prop_title,
		type: p.type,
		known: p.known,
		multi: Number(p.multi || 0),
		filter_tpl: p.filter_tpl ?? null,
		singlechoice: Number(p.singlechoice || 0),
		items: Number(p.items || 0),
		coverage: total ? Number((100 * Number(p.items || 0) / total).toFixed(1)) : 0,
		filterable: isFilterable(p),
		sources: p.sources ? p.sources.split(',') : [],
		...(p.type === 'number' ? {min: p.min == null ? null : Number(p.min), max: p.max == null ? null : Number(p.max)} : {})
	}))
	const props = [...normalize(values), ...normalize(texts), ...normalize(numbers)]
		.sort((a, b) => b.items - a.items || a.prop_nick.localeCompare(b.prop_nick))
	view.data.group = group
	view.data.items_count = total
	view.data.props = props
	return view.ret()
})
