import Shop from "/-shop/Shop.js"
import config from "@atee/config"
import Files from "/-sources/Files.js"
import unique from "/-nicked/unique.js"
import fs from "node:fs/promises"
import docx from "@atee/docx"
import Access from "/-controller/Access.js"
//import search from "/-shop/search.html.js"
//import cards from "/-shop/cards.html.js"
import nicked from "@atee/nicked"
import Rest from "@atee/rest"
const rest = new Rest()
export default rest


import rest_db from '/-db/rest.db.js'
rest.extra(rest_db)

import rest_shop from '/-shop/rest.shop.js'
rest.extra(rest_shop)


rest.addResponse('get-partner', async view => {
	const partner = view.data.partner = await view.get('partner')
	const conf = view.data.conf = await config('shop', true)
	if (!partner) return view.ret()
	return view.ret()
})
rest.addResponse('get-conf', async view => {
	const conf = view.data.conf = await config('shop', true)
	return view.ret()
})
rest.addResponse('get-filter-prop-more-search', async view => {
	const db = await view.get('db')	
	
	const hashs = await view.get('hashs')

	const prop = await view.get('prop')
	if (!~['more','column','secondary'].indexOf(prop.known)) return view.err('Нет доступа к свойству', 403)
	if (!~['value','text','number'].indexOf(prop.type)) return view.err('Нет доступа к свойству', 403)
	const prop_id = prop?.prop_id
	
	const {group_id} = await view.get('group#required')
	
	const bind = await Shop.getBind(db)
	//const {from, join, where, sort, bind} = await Shop.getWhereByGroupId(db, group_id || false,[], false, true)
	
	let list = []
	if (prop.type == 'value') {
		list = await db.all(`
			WITH RECURSIVE group_tree AS (
				SELECT ${group_id} as group_id
				UNION ALL
				SELECT sg.group_id
				FROM shop_groups sg, group_tree gt 
				WHERE sg.parent_id = gt.group_id
			)
			SELECT distinct va.value_title, va.value_nick as nick
			FROM group_tree gt, shop_itemgroups ig, sources_wvalues wva, sources_values va
			WHERE 
				ig.group_id = gt.group_id
				and wva.key_id = ig.key_id
				and wva.entity_id = ${bind.brendart_prop_id}
				and wva.prop_id = ${prop_id}
				and va.value_id = wva.value_id
				and (${hashs.map(hash => 'va.value_nick like "%' + hash.join('%" and va.value_nick like "%') + '%"').join(' or ') || '1 = 1'})
			-- ORDER BY RAND()
			LIMIT 1000
		`)

		
	} else if (prop.type == 'number') {
		list = await db.all(`
			WITH RECURSIVE group_tree AS (
				SELECT ${group_id} as group_id
				UNION ALL
				SELECT sg.group_id
				FROM shop_groups sg, group_tree gt 
				WHERE sg.parent_id = gt.group_id
			)
			SELECT distinct wn.number as nick
			FROM group_tree gt, shop_itemgroups ig, sources_wnumbers wn
			WHERE 
				ig.group_id = gt.group_id
				and wn.key_id = ig.key_id
				and wn.entity_id = ${bind.brendart_prop_id}
				and wn.prop_id = ${prop_id}
				and (${hashs.map(hash => 'wn.number like "%' + hash.join('%" and wn.number like "%') + '%"').join(' or ') || '1 = 1'})
			ORDER BY RAND()
			LIMIT 12
		`)
	}
	view.ans.list = list.map(row => {
		row['left'] = row.value_title || row.nick
		row['right'] = ''
		return row
	})
	
		
	// view.ans.list.push({
	// 	spec: 'any',
	// 	left: '<i>Любое значение</i>',
	// 	right: ''
	// })
	// view.ans.list.push({
	// 	spec: 'empty',
	// 	left: '<i>Без значения</i>',
	// 	right: ''
	// })
	
	
	return view.ret()
})
const cachedCatalog = async (section, group, md, partner, page, load, pagination = []) => {
	// Страница из конфигурации имеет фиксированную выборку. Произвольные
	// строки поиска, фильтры и нестандартную разбивку на страницы не храним.
	if (!page && (md.m || md.query || md.hashs?.length || Object.keys(md.mget || {}).length)) return load()
	if (pagination === null) return load()
	const key = [group.group_id, partner?.key || '', page, ...pagination]
	const entry = await Shop.cached(section, key, async () => {
		const data = await load()
		// Запрос за пределами списка возвращает последнюю страницу без нового ключа.
		return {json: JSON.stringify(data), keep: !data.pagination || pagination[0] === data.pagination.page}
	}, entry => entry.keep)
	return JSON.parse(entry.json)
}

rest.addResponse('get-search-filters', async view => {
	const db = await view.get('db')
	const conf = view.data.conf = await config('shop', true)
	const type = await view.get('type')
	let group, md
	if (type == 'page') {
		const page = await view.get('page#required')
		group = await Shop.getGroupByNick(db, page.group_nick)

		md = { m:page.m, mget: page.mget, query: page.query, hashs: page.hashs }		
		
	} else {
		group = view.data.group = await view.get('group#required')
		md = view.data.md = await view.get('md')
	}
	view.data.group = group
	view.data.md = md
	



	const partner = await view.get('partner')
	const pageKey = type == 'page' ? [md.mget, md.hashs] : null
	const filters = view.data.filters = await cachedCatalog('filters', group, md, partner, pageKey, async () => {
		const filters = []

		for (const prop_nick of group.filters) {
			const filter = await Shop.getFilterConf(db, prop_nick, group, md, partner, view.visitor)
			if (!filter) continue
			filters.push(filter)
		}

		for (const prop_nick in md.mget) {
			if (~group.filters.indexOf(prop_nick)) continue
			const filter = await Shop.getFilterConf(db, prop_nick, group, md, partner, view.visitor)
			if (!filter) continue
			filters.push(filter)
		}
		return filters
	})
	const props = view.data.props = {}
	const values = view.data.values = {}
	for (const filter of filters) {
		const prop = props[filter.prop_nick] = await Shop.getPropByNick(db, filter.prop_nick)
		if (prop.type != 'value') continue
		for (const value_nick of filter.values) {
			values[value_nick] = await Shop.getValueByNick(db, value_nick)
		}
	}
	for (const prop_nick in md.mget) {
		props[prop_nick] = await Shop.getPropByNick(db, prop_nick)
		const val = md.mget[prop_nick]
		if (typeof val == 'object') {
			for (const value_nick in val) {
				values[value_nick] = await Shop.getValueByNick(db, value_nick)
			}
		}
	}
	return view.ret()
})

rest.addResponse('get-search-root', async view => {
	const db = await view.get('db')
	const conf = view.data.conf = await config('shop', true)
	const type = await view.get('type')
	let group, md
	if (type == 'page') {
		const page = await view.get('page#required')
		group = await Shop.getGroupByNick(db, page.group_nick)
		md = { m: '', mget: page.mget, query: page.query, hashs: page.hashs }		
		
	} else {
		group = view.data.group = await view.get('group#required')
		md = view.data.md = await view.get('md')
	}
	view.data.group = group
	view.data.md = md
	
	await Shop.prepareMgetPropsValues(db, view.data, md.mget)
	
	

	const group_nick = group.group_nick
	view.data.text = await Shop.getGroupPage(group_nick, view.visitor)

	//if (reans.status == 404) reans.data = `<script>console.log('Статья поиска ${src}')</script>`
	//if (reans.status == 404) reans.data = ' ' //Иначе переадресация
	//if (reans.status == 404) view.status = 404


	
	

	return view.ret()
})

rest.addResponse('get-group-head', async view => {
	const group = await view.get('group#required')
	const head = await Shop.getGroupHead(group, view.visitor)
	return head
})
rest.addResponse('get-group-sitemap', async view => {
	const db = await view.get('db')
	const root = await view.get('shoproot#required')
	const conf = await config('shop')
	view.data.headings = await Shop.cached('group-sitemap', [root.group_id, conf.root_path], async () => {
		const childs = {}
		const root_path = conf.root_path.slice(1)
		await Shop.runGroupDown(db, root.group_id, async group => {
			const path = [root_path, 'group', group.group_nick].join('/')
			childs[path] = await Shop.getGroupHead(group, view.visitor)
		})

		const title = 'Группы каталога';
		const nick = nicked(title)
		const headings = {
			[nick]: { title, items:childs }
		}
		return headings
	})
	return view.ret()
})
rest.addResponse('get-search-article', async view => {
	const value_nick = await view.get('value_nick')	
	view.ext = 'txt'
	if (!value_nick) return " "
	const text = await Shop.getGroupPage(value_nick, view.visitor)
	return text || " "
})
rest.addResponse('get-page-head', async view => {
	const page = await view.get('page#required')	
	const head = {
		//group:'Страницы каталога',
		title: page.title,
		//name: page.title,
		description: page.description || '',
		image_src: page.image_src || ''
	}
	return head
})
rest.addResponse('get-page-sitemap', async view => {	
	const conf = await config('shop')
	view.data.headings = await Shop.cached('page-sitemap', [conf.root_path], async () => {

		const title = 'Страницы каталога'
		const nick = nicked(title)

		const path = conf.root_path.slice(1)
		const items = {}
		for (const page_nick in conf.pages) {
			const page = conf.pages[page_nick]
			items[path + '/page/' + page_nick] = {
				title: page.title,
				description: page.description || '',
				image_src: page.image_src || ''
			}
		}

		const headings = {[nick]: {title, items}}
		return headings
	})
	return view.ret()
})

import Selector from "/-shop/Selector.js"
// rest.addResponse('get-model-head', async view => {
// 	const model = await view.get('model#required')
// 	const art = await view.get('art')
// 	const db = await view.get('db')

// 	const data = {}
// 	await Shop.prepareItemPropsValues(db, data, model.recap)
// 	const ps = new Selector(model, data.props, data.values)
// 	const { root_path } = await config('shop')
	
// 	return Shop.getModelHead(ps, model, root_path)
// })
rest.addResponse('get-item-head', async view => {
	const model = await view.get('model#required')
	const query_nick = await view.get('art')
	const db = await view.get('db')

	const data = {}
	await Shop.prepareItemPropsValues(db, data, model.recap)
	const ps = new Selector(model, data.props, data.values)
	
	const r = ps.getItemByArt(query_nick, true)
	if (!r) return view.err('Позиция не найдена', 404)
	const {titem, item} = r
	// if (model.items[0]?.brendart[0] == item.brendart[0]) {
	// 	item['art'] = model.items[0][art]
	// }
	//const item = model.items.find(item => item.art?.[0] == art || item.brendart[0] == art) || model.items[0]	
	const { root_path } = await config('shop')
	return Shop.getItemHead(ps, item, root_path)
})

rest.addResponse('get-item-sitemap', async view => {
	const db = await view.get('db')
	const root = await view.get('shoproot#required')
	const conf = await config('shop')
	view.data.headings = await Shop.cached('item-sitemap', [root.group_id, conf.root_path], async () => {
		console.time('Shop.getSitemapItems')
		const list = await db.withTransaction(tx => Shop.getSitemapItems(tx, root.group_id))
		console.timeEnd('Shop.getSitemapItems')

		const root_path = conf.root_path.slice(1)

		const title = 'Позиции';
		const nick = nicked(title)
		const headings = {}
		for (const plop of list) {

			const path = [root_path, 'item', plop.brendmodel_nick]
			if (plop.art_nick) path.push(plop.art_nick)

			const head = await Shop.getPlopHead(plop, conf.root_path)

			const key = nick + '-' + plop.group_nick
			headings[key] ??= { title: title + ' ' + plop.group_title, items:{} }
			headings[key].items[path.join('/')] = head
		}
		return headings
	})
	return view.ret()
})

rest.addResponse('get-search-groups', async view => {
	const db = await view.get('db')
	const conf = view.data.conf = await config('shop', true)
	const type = await view.get('type')
	let group, md
	if (type == 'page') {
		const page = await view.get('page#required')
		group = await Shop.getGroupByNick(db, page.group_nick)
		md = { m: '', mget: page.mget, query: page.query, hashs: page.hashs }		
		
	} else {
		group = view.data.group = await view.get('group#required')
		md = view.data.md = await view.get('md')
	}
	view.data.group = group
	view.data.md = md
	

	const partner = await view.get('partner')
	const pageKey = type == 'page' ? [md.mget, md.hashs] : null
	const result = await cachedCatalog('groups', group, md, partner, pageKey, async () => {
		const data = {}

		const childs = data.childs = await Shop.getGroupFilterChilds(db, group.group_id)

		const modcounts = data.modcounts = {}
		const groups = data.groups = {}
		for (const group_nick of childs) {
			groups[group_nick] = await Shop.getGroupByNick(db, group_nick)
		}
		const ids = childs.map(nick => groups[nick].group_id)
		const counts = await Shop.getGroupModcounts(db, ids, [md.mget], md.hashs, partner)
		for (const nick of childs) modcounts[nick] = counts.get(groups[nick].group_id) ?? 0
		Shop.reduce(groups, ['group_title'])
		return data
	})
	Object.assign(view.data, result)
	return view.ret()
})

const getItem = (data, env) => {
	const model = data.model
	const art = env.crumb.child?.name || ''
	return model.items.find(item => item.art == art) || model.items[0]
}
rest.addResponse('get-item-check', async (view) => {
	const art = await view.get('art')
	const search = await view.get('query')	
	const conf = await config('shop', true)
	const model = view.data.model = await view.get('model#required')
	if (model.items.find(item => !item.brendart)) {
		console.log('wtf !item.brendart', art, search, model)
	}

	//http://127.0.0.1:8888/shop/item/dk-metall-sofiya?utm_source=yandex&utm_medium=cpc&utm_campaign=%7Bcampaign_id%7D&utm_content=%7Bgbid%7D%7C%7Bphrase_id%7D%7C%7Bregion_name%7D%7C%7Bposition_type%7D%7C%7Bposition%7D%7C%7Bdevice_type%7D%7C%7Bsource_type%7D&utm_term=%7BPHRASE%7D%7C%7Baddphrases%7D

	const item = model.items.find(item => item.art?.[0] == art || item.brendart[0] == art)
	
	if (!item) {
		const item = model.items[0]
		view.data.redirect = `${conf.root_path}/item/${item.brendmodel[0]}/${item.art?.[0] || item.brendart[0]}${search ? '?' + search : ''}`
		//console.log('redirect', view.data.redirect)
	}

	// const single = model.recap.brendmodel[0] == model.recap.brendart[0]
	// if ((!item && !single) || (single && art)) {
	// 	const item = model.items[0]
	// 	if (single) { //Распространённая ситуация
	// 		view.data.redirect = `${conf.root_path}/item/${item.brendmodel[0]}${search ? '?' + search : ''}`
	// 	} else {
	// 		view.data.redirect = `${conf.root_path}/item/${item.brendmodel[0]}/${item.art?.[0] || item.brendart[0]}${search ? '?' + search : ''}`
	// 	}
	// 	console.log('redirect', view.data.redirect)
	// }
	return view.ret()
})



rest.addResponse('get-model', async (view) => {
	const db = await view.get('db')

	const conf = view.data.conf = await config('shop', true)
	const root = view.data.root = await view.get('shoproot#required')
	

	const partner = await view.get('partner')
	view.data.partner = partner.key

	const model = view.data.model = await view.get('model#required')	
	
	

	//const groups = view.data.groups = await Shop.samples.getFreeGroupNicksByItem(db, model.recap)
	
	const groups = view.data.groups = {}
	for (const group_nick of model.group_nicks) {
		groups[group_nick] = await Shop.getGroupByNick(db, group_nick)
	}
	


	const files = view.data.files = (model.recap.files || []).map(src => Files.srcInfo(src))	
	
	for (const item of model.items) {
		if (!item.texts) continue
		item.texts = await Promise.all(item.texts.map(src => {
			const ext = (i => ~i ? src.slice(i + 1) : '')(src.lastIndexOf('.'))
			if (ext == 'docx') return docx.read(Access, src)
			return fs.readFile(src, 'utf8')
		}))
	}

	
	const props = view.data.props = {}
	const values = view.data.values = {}
	for (const prop_nick in model.recap) {
		const prop = props[prop_nick] = await Shop.getPropByNick(db, prop_nick)
		if (prop.type == 'text') continue
		for (const value_nick of model.recap[prop_nick]) {
			values[value_nick] = await Shop.getValueByNick(db, value_nick)
		}
	}
	
	return view.ret()
})



rest.addResponse('get-search-list', async (view) => {	
	const db = await view.get('db')
	const conf = view.data.conf = await config('shop', true)
	const type = await view.get('type')
	let group, md
	if (type == 'page') {
		const page = await view.get('page#required')
		group = await Shop.getGroupByNick(db, page.group_nick)
		md = { m: '', mget: page.mget, query: page.query, hashs: page.hashs }		
		
	} else {
		group = view.data.group = await view.get('group#required')
		md = view.data.md = await view.get('md')
	}
	view.data.group = group
	view.data.md = md
	const group_nick = group.group_nick
	
		
	const partner = await view.get('partner')

	let p = await view.get('p')
	const count = await view.get('count')
	const pageKey = type == 'page' ? [md.mget, md.hashs] : null
	const paginationKey = (!count || count == conf.limit) && Number.isInteger(p) && p > 0 ? [p, count || conf.limit] : null
	const result = await cachedCatalog('list', group, md, partner, pageKey, async () => {
		const data = {}
		const {from, join, where, sort, keys, countSql} = await Shop.getWhereByGroupIndexSort(db, group.group_id, [md.mget], md.hashs, partner)
		const countonpage = count || conf.limit
		const first = p === 1
		const select = start => db.all(`
			SELECT
				win.value_id,
				${keys} as key_ids${first ? ', COUNT(*) OVER() AS modcount' : ''}
			FROM ${from.join(', ')} ${join.join(' ')}
			WHERE ${where.join(' and ')}
			GROUP BY win.value_id
			ORDER BY ${sort.join(',')}
			LIMIT ${start}, ${countonpage}
		`)

		// Later pages need the total before clamping an out-of-range offset.
		let moditem_ids = first ? await select(0) : []
		const modcount = first ? moditem_ids[0]?.modcount ?? 0 : await db.col(countSql)
		const last = Math.max(1, Math.ceil(modcount / countonpage))
		const pagination = {last, page: Math.min(p, last)}
		if (!first && modcount) moditem_ids = await select((pagination.page - 1) * countonpage)

		const props = unique([
			'art',
			'brendart',
			'brendmodel',
			'brend',
			'parametrizaciya',
			'model',
			'naimenovanie',
			'images',
			'nalichie',
			'staraya-cena',
			'cena',
			...group.card_nicks
		])

		const list = await Shop.getModelsByItems(db, moditem_ids, partner, props, true)

		const res = { list, pagination, modcount, countonpage }
		Object.assign(data, res)

		await Shop.prepareModelsPropsValuesGroups(db, data, list)

		data.groups = {}
		data.groups[group_nick] = await Shop.getGroupByNick(db, group_nick)

		data.filtercost = await (async () => {
			if (!~group.filter_nicks.indexOf('cena')) return {max:0, min:0}
			const withoutcostget = {...md.mget}
			delete withoutcostget.cena
			const condition = await Shop.getWhereByGroupIndexWin(db, group.group_id, [withoutcostget], md.hashs, partner, 'sources_wnumbers')
			const prop = await Shop.getPropByNick(db, 'cena')
			if (!prop) return {max:0, min:0}
			return Shop.getNumberRange(db, view.visitor, condition, prop.prop_id)
		})();

		Shop.reduce(data.groups, ['group_title','category', 'filter_nicks'])
		Shop.reduce(data.values, ['value_title'])
		Shop.reduce(data.props, ['prop_title','card_tpl','name','unit','scale','type'])
		return data
	}, paginationKey)
	if (!result.list.length) view.status = 404
	if (result.list.length && !Object.hasOwn(result.list[0], 'toString')) Shop.decorateModels(result.list)
	Object.assign(view.data, result)
	return view.ret()
})

rest.addResponse('get-livemodels', async (view) => {
	const db = await view.get('db')

	const query = await view.get('query')
	const hashs = await view.get('hashs')
	const md = await Shop.getmd(db, '', query, hashs)

	const conf = view.data.conf = await config('shop', true)

	const partner = await view.get('partner')

	const root = await view.get('shoproot#required')
	

	const bind = await Shop.getBind(db)
	const {from, join, where} = await Shop.getWhereByGroupIndexWinMod(db, root.group_id, [md.mget], md.hashs, partner)	

	const countonpage = 12
	
	
	const moditem_ids = await db.all(`
		SELECT win.value_id, GROUP_CONCAT(win.key_id separator ',') as key_ids
		FROM ${from.join(', ')} ${join.join(' ')}
		WHERE ${where.join(' and ')}
		GROUP BY win.value_id 
		ORDER BY RAND()
		LIMIT ${countonpage}
	`)
	
	const count = await db.col(`
		SELECT count(distinct win.value_id)
		FROM ${from.join(', ')} ${join.join(' ')}
		WHERE ${where.join(' and ')}
	`)

	const group_ids = await db.colAll(`
		SELECT distinct g.group_id
		FROM shop_itemgroups g, ${from.join(', ')} ${join.join(' ')}
		WHERE ${where.join(' and ')}
		and g.key_id = win.key_id
	`)
	
	//const count = await Shop.getModcount(db, md, partner, root.group_nick)

	const props = [
		// 'brend',
		// 'model',
		// 'images',
		// 'nalichie',
		// 'staraya-cena',
		'art', //ссылка на позицию
		'brendmodel', //если нет наименования
		'naimenovanie', //главная строка в списке поиска
		'brendart', //если нет art то используется в ссылке
		'cena'
	]
		
	const list = await Shop.getModelsByItems(db, moditem_ids, partner, props)

	await Shop.prepareModelsPropsValuesGroups(db, view.data, list)

	view.data.groups = {}
	view.data.groups[root.group_nick] = root
	
	view.data.count = count
	view.data.list = list
	if (!list.length) view.status = 404

	//const group_ids = await Shop.getGroupIdsBymd(db, root.group_id, md, partner) //Все группы в которые входят позиции, которые соответсвуют поиску md.hashs	
	let rootpath = false //Путь до последней общей группы найденных
	let all = [] //Список все групп вместе с родителями
	for (const group_id of group_ids) {
		const path = []
		await Shop.runGroupUp(db, group_id, group => {
			path.unshift(group.group_nick)
			if (group === root) return false
		})
		if (!rootpath) rootpath = path
		rootpath = rootpath.filter(group_nick => ~path.indexOf(group_nick))
		all.push(...path)
	}
	all = unique(all)

	view.data.gcount = group_ids.length
	if (group_ids.length) {
		const group = await Shop.getGroupByNick(db, rootpath.pop()) //общий родитель
		let childs = group.childs.filter(group_nick => ~all.indexOf(group_nick))
		if (!childs.length) {
			childs = [group]
		} else {
			for (const i in childs) {
				const group_nick = childs[i]
				childs[i] = await Shop.getGroupByNick(db, group_nick)
			}
		}
		view.data.childs = childs.map(group => {
			view.data.groups[group.group_nick] = group
			return group.group_nick
		})
	} else {
		view.data.childs = []
	}

	
	Shop.reduce(view.data.groups, ['group_nick', 'group_title'])
	Shop.reduce(view.data.props, ['prop_title', 'type'])
	Shop.reduce(view.data.values, ['value_title'])

	return view.ret()
})


