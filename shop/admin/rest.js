import config from "@atee/config"
import nicked from "@atee/nicked"
import Access from "/-controller/Access.js"
import Shop from "/-shop/Shop.js"
import ShopAdmin from "/-shop/admin/ShopAdmin.js"
import Rest from "@atee/rest"
const rest = new Rest()
export default rest

import rest_set from '/-shop/admin/rest.set.js'
rest.extra(rest_set)
import rest_get from '/-shop/admin/rest.get.js'
rest.extra(rest_get)
import rest_shopadmin from '/-shop/admin/rest.shopadmin.js'
rest.extra(rest_shopadmin)

const MONTHS = {
	1: 'Янв', 2: 'Фев', 3: 'Мар', 4: 'Апр', 
	5: 'Май', 6: 'Июн', 7: 'Июл', 8: 'Авг', 
	9: 'Сен', 10: 'Окт', 11: 'Ноя', 12: 'Дек'
};
const STATCOLS = `
	year,
	month,
	poscount,
	modcount,
	groupcount,
	brandcount,
	filtercount,
	sourcecount,
	UNIX_TIMESTAMP(date_cost) as date_cost,
	withfilters,
	withbrands,
	withcost,
	withimg,
	withdescr,
	withname,
	withall
`
// Корзина и оформление могут относиться к разным месяцам.
// Берём текущие связи товара, один order_id учитывается один раз в каждом разрезе.
const demand = async (db, by, {group_id, brand_nick, source_id, days90} = {}) => {
	const history = by === 'month'
	const since = history ? 'IS NOT NULL' : days90 ? '>= NOW() - INTERVAL 90 DAY' : '>= DATE_FORMAT(NOW(), "%Y-%m-01")'
	const key = {group_id:'g.group_id', brand_nick:'brand.value_nick', source_id:'s.source_id', month:'EXTRACT(YEAR_MONTH FROM d.dt)'}[by]
	const joins = ['JOIN sources_values v ON v.value_nick = d.brendart_nick']
	const titles = {
		group_id: 'MAX(gr.group_title) group_title, MAX(gr.parent_id) parent_id,',
		source_id: 'MAX(so.source_title) source_title,',
		brand_nick: 'MAX(brand.value_title) brand_title, MAX(br.comment) comment,'
	}
	if (by === 'group_id' || group_id) joins.push('LEFT JOIN shop_allitemgroups g ON g.key_id = v.value_id')
	if (by === 'brand_nick' || brand_nick) joins.push(`
		JOIN sources_wvalues w ON w.key_id = v.value_id AND w.entity_id = :brendart_prop_id AND w.prop_id = :brend_prop_id
		JOIN sources_values brand ON brand.value_id = w.value_id`)
	if (by === 'source_id' || source_id) joins.push('JOIN sources_wcells s ON s.key_id = v.value_id AND s.entity_id = :brendart_prop_id')
	if (by === 'group_id') joins.push('LEFT JOIN shop_groups gr ON gr.group_id = g.group_id')
	if (by === 'source_id') joins.push('JOIN sources_sources so ON so.source_id = s.source_id')
	if (by === 'brand_nick') joins.push('LEFT JOIN shop_brands br ON br.brand_nick = brand.value_nick')
	return db.all(`
		SELECT ${key} AS id, ${titles[by] || ''}
			COUNT(DISTINCT IF(d.placed = 0, d.order_id, NULL)) AS basketcount,
			COUNT(DISTINCT IF(d.placed = 1, d.order_id, NULL)) AS ordercount
		FROM (
			SELECT order_id, brendart_nick, dateadd AS dt, 0 AS placed FROM shop_basket WHERE dateadd ${since}
			UNION ALL
			SELECT b.order_id, b.brendart_nick, o.datecheck, 1 FROM shop_orders o
			JOIN shop_basket b ON b.order_id = o.order_id WHERE o.datecheck ${since}
		) d
		${joins.join(' ')}
		WHERE 1
			${group_id ? 'AND g.group_id = :group_id' : ''}
			${brand_nick ? 'AND brand.value_nick = :brand_nick' : ''}
			${source_id ? 'AND s.source_id = :source_id' : ''}
		GROUP BY ${key} ${by === 'group_id' ? 'WITH ROLLUP' : ''}
	`, {...await Shop.getBind(db), group_id, brand_nick, source_id})
}

const addDemand = async (db, rows, by, options, parent = null) => {
	const counts = new Map((await demand(db, by, options)).map(row => [row.id, row]))
	for (const row of rows) {
		const count = counts.get(row[by])
		row.basketcount = count?.basketcount || 0
		row.ordercount = count?.ordercount || 0
		counts.delete(row[by])
	}
	// Спрос уже есть, а нового бренда, источника или группы ещё нет в снимке.
	for (const row of counts.values()) {
		if (by === 'group_id' && (!row.id || row.parent_id !== parent)) continue
		rows.push({...row, [by]:row.id})
	}
}

const latest = db => db.fetch(`SELECT year, month, UNIX_TIMESTAMP(date_restat) AS date_restat
	FROM shop_stat ORDER BY year DESC, month DESC LIMIT 1`)

rest.addAction('brief-plop', ['admin'], async view => {
	const db = await view.get('db')
	const detail = await view.get('detail') || 'groups'
	
	const brand_nick = await view.get('brand_nick')
	const source_id = await view.get('source_id')
	const plot = view.data.plot = {}
	
	const conf = await config('shop')
	view.data.conf = await config('shop', true)
	const root = view.data.root = await Shop.getGroupByNick(db, conf.root_nick)
	const group_id = await view.get('group_id')
	const group = view.data.group = group_id ? await Shop.getGroupById(db, group_id) : false

	let rows
	const preset = view.data.preset = await view.get('preset')
	const orders = preset === 'orders'
	if (orders) {
		rows = await demand(db, 'month', {group_id, brand_nick:detail === 'brand' && brand_nick, source_id:detail === 'source' && source_id})
		rows = rows.sort((a,b) => a.id - b.id).map(({id, basketcount, ordercount}) => ({year:Math.floor(id / 100), month:id % 100, basketcount, ordercount}))
	} else if (detail == 'brand') {

		rows = group_id ? await db.all(`
			select ${STATCOLS}
			from shop_stat_groups_brands sg
			WHERE sg.group_id = :group_id and sg.brand_nick = :brand_nick
			order by year, month
		`, {brand_nick, group_id}): await db.all(`
			select ${STATCOLS}
			from shop_stat_brands sg
			where sg.brand_nick = :brand_nick
			order by year, month
		`, {brand_nick})
	} else if (detail == 'source') {		

		rows = group_id ? await db.all(`
			select ${STATCOLS}
			from shop_stat_groups_sources sg
			WHERE sg.group_id = :group_id and sg.source_id = :source_id
			order by year, month
		`, {source_id, group_id}): await db.all(`
			select ${STATCOLS}
			from shop_stat_sources sg
			where sg.source_id = :source_id
			order by year, month
		`, {source_id})
	} else {
		rows = group_id ? await db.all(`
			select ${STATCOLS}
			from shop_stat_groups sg
			WHERE sg.group_id = :group_id
			order by year, month
		`, {group_id}): await db.all(`
			select ${STATCOLS}
			from shop_stat sg
			order by year, month
		`, {group_id})
	}

	plot.label = []
	plot.data = {}
	const now = await db.col('SELECT YEAR(NOW()) * 12 + MONTH(NOW()) - 1')
	const months = new Map(rows.map(row => [row.year * 12 + Number(row.month) - 1, row]))
	const keys = Object.keys(rows[0] || {}).filter(key => key !== 'month' && key !== 'year')
	for (const key of keys) plot.data[key] = []
	for (let i = months.keys().next().value; i <= now; i++) {
		plot.label.push(MONTHS[i % 12 + 1] + ' ' + Math.floor(i / 12) + (orders && i === now ? ' (неполный)' : ''))
		for (const key of keys) plot.data[key].push(months.get(i)?.[key] ?? (orders ? 0 : null))
	}
	return view.ret()
})

rest.addAction('inform', ['admin'], async view => {
	const db = await view.get('db')

	const conf = await config('shop')
	view.data.root_nick = conf.root_nick
	view.data.root_path = conf.root_path
	const group_id = await Shop.getGroupIdByNick(db, conf.root_nick)

	const ym = view.data.snapshot = await latest(db)

	view.data.brands = !ym ? [] : await db.all(`
		SELECT
			va.value_nick as brand_nick,
			va.value_title as brand_title,
			br.comment,
			poscount,
			modcount,
			groupcount,
			brandcount,
			sourcecount,
			UNIX_TIMESTAMP(date_cost) as date_cost,
			withcost,
			withimg,
			withdescr,
			withall

		FROM
			shop_stat_groups_brands st,
			sources_values va
				LEFT JOIN shop_brands br ON (va.value_nick = br.brand_nick)
			
		WHERE year = :year and month = :month
			and va.value_nick = st.brand_nick
			and st.group_id = :group_id
		ORDER by year DESC, month DESC
	`, {group_id, ...ym})

	await addDemand(db, view.data.brands, 'brand_nick', {group_id, days90:true})
	return view.ret()
})
rest.addAction('brief', ['admin'], async view => {
	const db = await view.get('db')
	const brand_nick = await view.get('brand_nick')

	const source_id = await view.get('source_id')

	
	view.data.source = source_id ? await db.fetch(`select source_id, source_title from sources_sources where source_id = :source_id`, {source_id}) : false
	view.data.brand = brand_nick ? await db.fetch(`select value_title as brand_title, value_id as brand_id from sources_values where value_nick = :brand_nick`, {brand_nick}) : false	

	const conf = await config('shop')
	view.data.conf = await config('shop', true)
	const root = view.data.root = await Shop.getGroupByNick(db, conf.root_nick)
	const group_id = await view.get('group_id')
	const group = view.data.group = group_id ? await Shop.getGroupById(db, group_id) : false

	const ym = view.data.snapshot = await latest(db)

	const rootsql = group_id && !group.parent_id ? `
			select -1 as ordain, "<b><i>.. Корень</i></b>" as group_title, null as group_id, ${STATCOLS}
			from shop_stat st
			WHERE year = :year and month = :month
			
			UNION ALL
	` : ''
	const groups = view.data.groups = !ym ? [] : await db.all(`
			${rootsql}

			select 0 as ordain, CONCAT('<b>.. ', gr.group_title ,'</b>') as group_title, gr.group_id, ${STATCOLS}
			from shop_stat_groups st, shop_groups gr
			WHERE year = :year and month = :month and gr.group_id <=> :parent_id
			and gr.group_id = st.group_id

			UNION ALL

			select gr.ordain, gr.group_title, st.group_id, ${STATCOLS}
			from shop_stat_groups st, shop_groups gr
			WHERE year = :year and month = :month and gr.parent_id <=> :group_id
			and gr.group_id = st.group_id

			ORDER by ordain
	`, { group_id, parent_id: group?.parent_id || null, ...ym})

	for (const group of groups) {
		if (!group.group_id) continue
		group.group = await Shop.getGroupById(db, group.group_id)
	}

	const prefix = group_id ? 'shop_stat_groups' : 'shop_stat'
	const scope = group_id ? 'AND st.group_id = :group_id' : ''
	view.data.sources = !ym ? [] : await db.all(`
		SELECT so.source_title, so.source_id, ${STATCOLS}
		FROM ${prefix}_sources st JOIN sources_sources so USING (source_id)
		WHERE year = :year AND month = :month ${scope}
	`, {group_id, ...ym})
	view.data.brands = !ym ? [] : await db.all(`
		SELECT va.value_nick AS brand_nick, va.value_title AS brand_title, ${STATCOLS}
		FROM ${prefix}_brands st JOIN sources_values va ON va.value_nick = st.brand_nick
		WHERE year = :year AND month = :month ${scope}
	`, {group_id, ...ym})

	await addDemand(db, groups, 'group_id', {}, group_id)
	await addDemand(db, view.data.sources, 'source_id', {group_id})
	await addDemand(db, view.data.brands, 'brand_nick', {group_id})
	return view.ret()
})
rest.addAction('poss', ['admin'], async view => {
	const db = await view.get('db')
	const hashs = await view.get('hashs')
	const bind = await Shop.getBind(db)
	const group_id = await view.get('group_id')
	const count = await view.get('count') || 25
	if (group_id) view.data.group = await Shop.getGroupById(db, group_id)

	const source_id = await view.get('source_id')
	if (source_id) {
		view.data.source = await db.fetch(`select source_id, source_title from sources_sources where source_id = :source_id`, {source_id})
	}

	const origm = await view.get('m')
	const query = await view.get('query')

	const md = view.data.md = await Shop.getmd(db, origm, query, hashs)	

	await Shop.prepareMgetPropsValues(db, view.data, md.mget)

	const from = ['sources_witems win']
	const join = []
	const where = [`win.entity_id = ${bind.brendart_prop_id}`]
	if (group_id) {
		from.unshift('shop_allitemgroups ig')
		where.push(`ig.key_id = win.key_id AND ig.group_id = ${group_id}`)
	}
	if (source_id) {
		from.unshift('sources_wcells wce')
		where.push(`wce.entity_id = win.entity_id AND wce.key_id = win.key_id AND wce.source_id = ${source_id}`)
	}
	await Shop.addWhereSamples(db, from, join, where, [md.mget], hashs)
	const sql = `FROM ${from.join(', ')} ${join.join(' ')} WHERE ${where.join(' AND ')}`
	const key_ids = await db.colAll(`SELECT DISTINCT win.key_id ${sql} ORDER BY RAND() LIMIT ${count}`)
	view.data.count = await db.col(`SELECT COUNT(DISTINCT win.key_id) ${sql}`)

	const items = await ShopAdmin.getItems(db, key_ids) //{key_id: {prop_id: text}}
	const table = await ShopAdmin.getTable(db, items) //items => {head: [prop_title], rows:[[text]], prop_ids, key_ids}

	table.groups = []
	for (const key_id of table.key_ids) {
		const groups = await db.all(`
			select gr.group_title, gr.group_id 
			from shop_groups gr, shop_itemgroups ig
			where ig.key_id = ${key_id} and gr.group_id = ig.group_id
		`)
		table.groups.push(groups)
	}

	view.data.table = table

	return view.ret()
})

rest.addAction('main', async view => {
	const isdb = await view.get('isdb')
	view.data.admin = await Access.isAdmin(view.visitor.client.cookie)
	view.data.isdb = !!isdb
	if (!view.data.admin || !view.data.isdb) return view.err()


	const db = await view.get('db')
	//const rows = await ShopAdmin.getStatRows(db)
	//view.data.rows = rows


	const conf = await config('sources')
	view.data.dir = conf.dir
	return view.ret()
})
rest.addAction('settings', ['admin'], async view => {

	const conf = await config('shop')
	view.data.dir = conf.dir
	view.data.exporttables = rest_shopadmin.exporttables

	const db = await view.get('db')

	view.data.date_access = Math.round(Access.getAccessTime() / 1000)
	view.data.date_update = Math.round(Access.getUpdateTime() / 1000)
	view.data.tables = await db.estimate(rest_shopadmin.TABLES)
	return view.ret()
})
rest.addAction('brands', ['admin'], async view => {
	const db = await view.get('db')

	return view.ret()
})
rest.addAction('props', ['admin'], async view => {
	const db = await view.get('db')
	const hashs = await view.get('hashs')
	const list = await db.all(`
		SELECT 
			bp.prop_nick, 
			bp.singlechoice + 0 as singlechoice,
			bp.card_tpl, 
			bp.filter_tpl, 
			pr.known,
			pr.comment,
			pr.type,
			pr.multi + 0 as multi,
			pr.prop_title, 
			pr.prop_id
		FROM shop_props bp
			LEFT JOIN sources_props pr on pr.prop_nick = bp.prop_nick
		WHERE pr.prop_id is null
		order by pr.ordain
	`)

	view.data.props = await db.all(`
		SELECT 
			bp.singlechoice + 0 as singlechoice,
			bp.card_tpl, 
			bp.filter_tpl, 
			pr.prop_nick, 
			pr.known,
			pr.comment,
			pr.type,
			pr.multi + 0 as multi,
			pr.prop_title, 
			pr.prop_id
		FROM sources_props pr
			LEFT JOIN shop_props bp on pr.prop_nick = bp.prop_nick
		WHERE
		(${hashs.map(hash => 'pr.prop_nick like "%' + hash.join('%" and pr.prop_nick like "%') + '%"').join(' or ') || '1 = 1'}) 
		-- ORDER BY rand()
		order by pr.ordain
		limit 100
	`)
	for(const row of list) {
		view.data.props.unshift(row)
	}
	
	return view.ret()
})
rest.addAction('groups', ['admin'], async view => {
	const db = await view.get('db')
	const group_id = await view.get('group_id')
	const group = view.data.group = await ShopAdmin.getGroupById(db, group_id)
	const hashs = await view.get('hashs')
	const bind = await Shop.getBind(db)
	view.data.conf = await config('shop', true)
	const count = await view.get('count') || 25	


	if (group) {

		view.data.filters = await db.all(`
			SELECT fi.prop_nick, pr.prop_title, pr.prop_id
			FROM shop_filters fi
				LEFT JOIN sources_wprops pr on pr.prop_nick = fi.prop_nick
			WHERE fi.group_id = ${group_id}
			order by fi.ordain
		`)
		view.data.cards = await db.all(`
			SELECT ca.prop_nick, pr.prop_title, pr.prop_id
			FROM shop_cards ca
				LEFT JOIN sources_wprops pr on pr.prop_nick = ca.prop_nick
			WHERE ca.group_id = ${group_id}
			order by ca.ordain
		`)
		
		
		
		const samples = await db.all(`
			SELECT distinct 
				sa.sample_id, 
				sp.prop_nick, 
				sp.spec, 
				pr.type, 
				spv.number,
				spv.value_nick, 
				pr.scale,
				pr.prop_title, 
				if(wv.value_id, va.value_title, null) as value_title
			FROM shop_samples sa
				LEFT JOIN shop_sampleprops sp on sp.sample_id = sa.sample_id
				LEFT JOIN shop_samplevalues spv on (spv.sample_id = sa.sample_id and spv.prop_nick = sp.prop_nick)
				LEFT JOIN sources_wprops pr on pr.prop_nick = sp.prop_nick
				LEFT JOIN sources_values va on va.value_nick = spv.value_nick
				LEFT JOIN sources_wvalues wv on (wv.entity_id = ${bind.brendart_prop_id} and va.value_id = wv.value_id and wv.prop_id = pr.prop_id)
			WHERE sa.group_id = ${group_id}
			ORDER BY sa.date_create, sp.date_create, spv.date_create
		`)
		
		view.data.samples = Object.groupBy(samples, row => row.sample_id)
		for (const sample_id in view.data.samples) {
			view.data.samples[sample_id] = Object.groupBy(view.data.samples[sample_id], row => row.prop_nick)
			delete view.data.samples[sample_id]['null']
		}
	}

	if (group) {
		const {poscount, modcount} = await db.fetch(`
		 	SELECT count(distinct win.key_id) as poscount, count(distinct win.value_id) as modcount
		 	FROM sources_wvalues win, shop_allitemgroups ig
		 	WHERE win.entity_id = ${bind.brendart_prop_id} and win.prop_id = ${bind.brendmodel_prop_id}
		 	and ig.key_id = win.key_id and ig.group_id = ${group_id}
		`)
		view.data.poscount = poscount
		view.data.modcount = modcount
	} else {
		const {poscount, modcount} = await db.fetch(`
		 	SELECT count(distinct win.key_id) as poscount, count(distinct win.value_id) as modcount
		 	FROM sources_wvalues win
		 	WHERE win.entity_id = ${bind.brendart_prop_id} and win.prop_id = ${bind.brendmodel_prop_id}
		`)
		view.data.poscount = poscount
		view.data.modcount = modcount
	}


	if (group) {
		view.data.freetable = await ShopAdmin.getFreeTableByGroupIndex(db, group?.parent_id, hashs, count)
		view.data.myfreetable = await ShopAdmin.getFreeTableByGroupIndex(db, group?.group_id, hashs, count)
	}
	
	
	
	
	// const test1 = await ShopAdmin.getSamplesByGroupId(db, 1)
	// const test4 = await ShopAdmin.getSamplesByGroupId(db, 4)
	// const samples = Shop.addSamples(test1, test4)
	// console.log('test1', test1)
	// console.log('test4', test4)
	// console.log('samples', samples)

	//return view.ret()



	const childs = view.data.childs = await db.all(`
		SELECT gr.group_id, 
			(select count(*) from shop_allitemgroups ig where ig.group_id = gr.group_id) as poscount,
			(select count(*) from shop_itemgroups ig where ig.group_id = gr.group_id) as freeposcount
		FROM shop_groups gr
		WHERE gr.parent_id <=> :group_id
		ORDER BY gr.ordain
	`, { group_id: group?.group_id || null })

	for (const i in childs) {
		const row = childs[i]
		row.busyposcount = row.poscount - row.freeposcount
		const group_id = row.group_id
		childs[i].group = await Shop.getGroupById(db, group_id)
	}

	return view.ret()
})