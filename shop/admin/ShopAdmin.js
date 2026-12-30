import matchItems from "/-shop/matchItems.js"
import Shop from "/-shop/Shop.js"
import config from "@atee/config"
import nicked from "@atee/nicked"
import unique from '/-nicked/unique.js'
import PerformanceMonitor from "/-sources/PerformanceMonitor.js"
import BulkInserter from "/-sources/BulkInserter.js"
import scheduleWeekTask from "/-sources/scheduleWeekTask.js"
import Recalc from '@atee/recalc'
const ShopAdmin = {}
export default ShopAdmin


// ShopAdmin.getActivities = async db => {
// 	const dates = await db.fetch(`
// 		SELECT 
// 			UNIX_TIMESTAMP(date_index) as date_index, 
// 			UNIX_TIMESTAMP(date_recalc) as date_recalc 
// 		FROM shop_settings
// 	`)
// 	dates.date_index = new Date(dates.date_index * 1000)
// 	dates.date_recalc = new Date(dates.date_recalc * 1000)

// 	dates.publicateneed = dates.date_recalc > dates.date_index
// 	return dates
// }
// ShopAdmin.checkActivities = async (db) => {
// 	await db.exec(`INSERT IGNORE INTO shop_settings (singleton, comment) VALUES ('X','Общий комментарий')`)
// }
ShopAdmin.getGroupById = async (db, group_id = false) => {
	if (!group_id) return false
	const group = await db.fetch(`
		SELECT 
			gr.group_id,
			gr.group_nick,
			gr.group_title,
			gr.group_id,
			gr.ordain,
			gr.description,
			gr.blockquote,
			gr.image_src,
			gr.parent_id,
			pr.group_title as parent_title,
			pr.group_nick as parent_nick,
			pr.group_name as parent_name,
			gr.self_filters + 0 as self_filters,
			gr.self_cards + 0 as self_cards
		FROM shop_groups gr
			LEFT JOIN shop_groups pr on (pr.group_id = gr.parent_id)
		WHERE gr.group_id = :group_id
	`, {group_id})
	if (!group) return false
	group.childs = await db.colAll(`select group_id from shop_groups where parent_id = :group_id`, {group_id})
	return group
}
ShopAdmin.getSamplesByGroupId = async (db, group_id = null) => {	
	

	const list = group_id ? await db.all(`
		SELECT sa.sample_id, sp.prop_nick, if(pr.type = "number", spv.number, spv.value_nick) as value_nick, sp.spec
		FROM shop_samples sa
			LEFT JOIN shop_sampleprops sp on sp.sample_id = sa.sample_id
			LEFT JOIN shop_samplevalues spv on (spv.sample_id = sa.sample_id and spv.prop_nick = sp.prop_nick)
			LEFT JOIN sources_wprops pr on pr.prop_nick = sp.prop_nick
		WHERE sa.group_id = :group_id 		
		ORDER BY sa.date_create, sp.date_create, spv.date_create
	`, {group_id}) : [] 
	/*await db.all(`
		SELECT sa.sample_id, sp.prop_nick, spv.value_nick, sp.spec
		FROM shop_groups gr, shop_samples sa
			LEFT JOIN shop_sampleprops sp on sp.sample_id = sa.sample_id
			LEFT JOIN shop_samplevalues spv on (spv.sample_id = sa.sample_id and spv.prop_nick = sp.prop_nick)
		WHERE gr.parent_id is null and sa.group_id = gr.group_id
		ORDER BY sa.date_create, sp.date_create, spv.date_create
	`)*/


	const sampleids = {}
	for (const {sample_id, prop_nick, value_nick, spec} of list) {
		if (!prop_nick) continue
		//if (!value_nick && spec == 'exactly') continue
		sampleids[sample_id] ??= {}
		if (spec == 'exactly') {
			sampleids[sample_id][prop_nick] ??= {}
			if (value_nick)	sampleids[sample_id][prop_nick][value_nick] = 1
		} else {
			sampleids[sample_id][prop_nick] = spec
		}
	}
	/*
		[
			{
				cena: {from:1, upto:2}
				art: {
					nick: 1, 
					some: 1, 
					test: 1
				},
				images: empty,
				ves: any,
			}, {
				...	
			}
		]
	*/
	return Object.values(sampleids)
}

ShopAdmin.getSamplesUpByGroupId = async (db, group_id = null, childsamples = [{}]) => {
	const groupsamples = await ShopAdmin.getSamplesByGroupId(db, group_id)
	//if (!groupsamples.length) return []
	const samples = Shop.addSamples(groupsamples, childsamples)

	const group = await ShopAdmin.getGroupById(db, group_id)
	if (group_id && group.parent_id) return ShopAdmin.getSamplesUpByGroupId(db, group.parent_id, samples) //childsamples
	return samples
}
ShopAdmin.getWhereBySamples = async (db, samples, hashs = [], partner = false, fulldef = false) => {
	//fulldef false значит без выборки ничего не показываем, partner нужен чтобы выборка по цене была по нужному ключу
	//win.key_id - позиция, wva.value_id - модель

	//sources_wcells wca, 
	const bind = await Shop.getBind(db)
	const from = ['sources_wvalues win']
	const join = []
	const where = [`
		win.entity_id = ${bind.brendart_prop_id} and win.prop_id = ${bind.brendmodel_prop_id}
	`]
	
	const sort = await Shop.addWhereSamples(db, from, join, where, samples, hashs, partner, !fulldef)
	return {from, join, where, sort}


	// //and wca.entity_id = win.entity_id and wca.key_id = win.key_id and wca.prop_id = win.prop_id
	// if (hashs.length) {
	// 	from.unshift('sources_witems wit')
	// 	where.push('wit.entity_id = win.entity_id and wit.key_id = win.key_id')
	// 	where.push('(' + hashs.map(hash => 'wit.search like "% ' + hash.join('%" and wit.search like "% ') + '%"').join(' or ')+')' || '1 = 1')
	// }

	// //let sort = ['wca.source_id, wca.sheet_index, wca.row_index, wca.col_index']

	// const whereor = []
	// let i = 0

	// for (const sample of samples) { //OR

	// 	const whereand = []
	// 	for (const prop_nick in sample) { //Находим позиции группы
	// 		const prop = await Shop.getPropByNick(db, prop_nick)
			

	// 		i++
	// 		if (prop.type == 'value') {
	// 			join.push(`
	// 				LEFT JOIN sources_wvalues da${i} ON (
	// 					da${i}.entity_id = win.entity_id 
	// 					and da${i}.key_id = win.key_id 
	// 					and da${i}.prop_id = ${prop.prop_id || 0}
	// 				)
	// 			`)
	// 		} else if (prop.type == 'number') {
	// 			if (prop_nick == 'cena') {
	// 				const {prop_id} = partner?.cost_nick ? await Shop.getPropByNick(db, partner?.cost_nick) : prop  //Подмена цены
	// 				join.push(`
	// 					LEFT JOIN sources_wnumbers da${i} ON (
	// 						da${i}.entity_id = win.entity_id 
	// 						and da${i}.key_id = win.key_id 
	// 						and da${i}.prop_id = ${prop_id || 0}
	// 					)
	// 				`)
	// 			} else {
	// 				join.push(`
	// 					LEFT JOIN sources_wnumbers da${i} ON (
	// 						da${i}.entity_id = win.entity_id 
	// 						and da${i}.key_id = win.key_id 
	// 						and da${i}.prop_id = ${prop.prop_id || 0}
	// 					)
	// 				`)
	// 			}
	// 		} else if (prop.type == 'text') {
	// 			join.push(`
	// 				LEFT JOIN sources_wtexts da${i} ON (
	// 					da${i}.entity_id = win.entity_id 
	// 					and da${i}.key_id = win.key_id 
	// 					and da${i}.prop_id = ${prop.prop_id || 0}
	// 				)
	// 			`)
	// 		} else {
				
	// 		}
	// 		if (typeof(sample[prop_nick]) == 'object') { //Значение не объект
	// 			if (prop.type == 'value') {
					
	// 				const value_ids = []
	// 				for (const value_nick in sample[prop_nick]) {
	// 					const value = await Shop.getValueByNick(db, value_nick)
	// 					value_ids.push(value?.value_id || 0)
	// 				}
	// 				if (value_ids.length) { //У позиции с мульти значениями может совпать два значения и будет дубль
	// 					whereand.push(`
	// 						da${i}.value_id in (${value_ids.join(', ')})
	// 					`)
	// 				} else {
	// 					whereand.push(`1=0`)
	// 				}
	// 			} else if (prop.type == 'number') {

	// 				const isdiscost = partner?.discount && prop_nick == 'cena'
	// 				const disCost = isdiscost ? number => Math.round(number * (100 + partner.discount) / 100) : number => number
						
	// 				if (sample[prop_nick]['upto'] || sample[prop_nick]['from']) {
	// 					//sort = []
	// 					if (sample[prop_nick]['upto']) {
	// 						const number = disCost(sample[prop_nick]['upto'])
	// 						whereand.push(`da${i}.number <= ${number}`)
	// 						//sort.push(`da${i}.number DESC`)
	// 					}
	// 					if (sample[prop_nick]['from']) {
	// 						const number = disCost(sample[prop_nick]['from'])
	// 						whereand.push(`da${i}.number >= ${number}`)
	// 						//sort.push(`da${i}.number ASC`)
	// 					}
	// 				} else {
	// 					const numbers = Object.keys(sample[prop_nick]).map(number => disCost(number))
	// 					if (numbers.length) {
	// 						whereand.push(`
	// 							da${i}.number in (${numbers.join(', ')})
	// 						`)
	// 					} else {
	// 						whereand.push(`1=0`)
	// 					}
	// 				}	
	// 			} else { //Неизвестный prop.type
	// 				where.push(`1=0`) //что делать если в sample не существующее свойство, должно быть найдено 0
	// 			}
	// 		} else { //Значение не объект
	// 			if (prop.type == 'value') {
					
	// 				if (sample[prop_nick] == 'any') {
	// 					// whereand.push(`
	// 					// 	da${i}.value_id is not null
	// 					// `)
	// 					whereand.push(`
	// 						da${i}.multi_index = 0
	// 					`)
	// 				} else if (sample[prop_nick] == 'empty') {

	// 					whereand.push(`
	// 						da${i}.value_id is null
	// 					`)
	// 				}
	// 			} else if (prop.type == 'number') {

	// 				if (sample[prop_nick] == 'any') {
	// 					// whereand.push(`
	// 					// 	da${i}.number is not null
	// 					// `)
	// 					whereand.push(`
	// 						da${i}.multi_index = 0
	// 					`)
	// 				} else if (sample[prop_nick] == 'empty') {
	// 					whereand.push(`
	// 						da${i}.number is null
	// 					`)
	// 				} else {
	// 					where.push(`1=0`)
	// 				}
	// 			} else if (prop.type == 'text') {

	// 				if (sample[prop_nick] == 'any') {
	// 					// whereand.push(`
	// 					// 	da${i}.text is not null
	// 					// `)
	// 					whereand.push(`
	// 						da${i}.multi_index = 0
	// 					`)
	// 				} else if (sample[prop_nick] == 'empty') {
	// 					whereand.push(`
	// 						da${i}.text is null
	// 					`)
	// 				} else {
	// 					where.push(`1=0`)
	// 				}
	// 			} else {
	// 				where.push(`1=0`)
	// 			}
	// 		}
	// 	}
	// 	if (whereand.length) whereor.push(whereand.join(` and `))
	// }
	// if (whereor.length)	where.push(`((${whereor.join(') or (')}))`)
	// else if (!fulldef) where.push(`1=0`)
	// return {from, join, where}
}


// const calcPositions = async (db, group_id) => {
// 	const bind = await Shop.getBind(db)
// 	const samples = await ShopAdmin.getSamplesUpByGroupId(db, group_id)	
// 	const {from, join, where} = await ShopAdmin.getWhereBySamples(db, samples)
// 	const count = await db.col(`
// 		SELECT count(distinct win.key_id)
// 		FROM ${from.join(', ')} ${join.join(' ')}
// 		WHERE ${where.join(' and ')}
// 	`, bind)
// 	return count
// }
// const calcModels = async (db, group_id) => {
// 	const bind = await Shop.getBind(db)
// 	const samples = await ShopAdmin.getSamplesUpByGroupId(db, group_id)	
// 	const {from, join, where} = await ShopAdmin.getWhereBySamples(db, samples)
// 	const count = await db.col(`
// 		SELECT count(distinct wva.value_id)
// 		FROM ${from.join(', ')} ${join.join(' ')}
// 		WHERE ${where.join(' and ')}
// 	`, bind)
// 	return count
// }
// const calcBrands = async (db, group_id) => {
// 	const samples = await ShopAdmin.getSamplesUpByGroupId(db, group_id)
// 	const bind = await Shop.getBind(db)
// 	const {from, join, where} = await ShopAdmin.getWhereBySamples(db, samples)
// 	const prop = await Shop.getPropByNick(db, 'brend')
// 	if (!prop) return 0
// 	const count = await db.col(`
// 		SELECT count(distinct br.value_id)
// 		FROM ${from.join(', ')} ${join.join(' ')}
// 		left join sources_wvalues br on (br.entity_id = :brendart_prop_id and br.key_id = win.key_id and br.prop_id = :prop_id)
// 		WHERE ${where.join(' and ')}
// 	`, {...bind, ...prop})
// 	return count
// }
// const calcSources = async (db, group_id) => {
// 	const samples = await ShopAdmin.getSamplesUpByGroupId(db, group_id)
// 	const bind = await Shop.getBind(db)
// 	const {from, join, where} = await ShopAdmin.getWhereBySamples(db, samples)
	
// 	const count = await db.col(`
// 		SELECT count(distinct ce.source_id)
// 		FROM ${from.join(', ')} ${join.join(' ')}
// 			left join sources_wcells ce on (ce.entity_id = win.entity_id and ce.key_id = win.key_id)
// 		WHERE ${where.join(' and ')}
// 	`, {...bind})
// 	return count
// }
// const calcDateContent = async (db, group_id) => {
// 	const group_ids = await Shop.getAllGroupIds(db, group_id)
// 	if (!group_ids.length) return null
// 	const bind = await Shop.getBind(db)
// 	const {prop_id} = await Shop.getPropByNick(db, 'cena')
// 	const date_content = await db.col(`
// 		SELECT UNIX_TIMESTAMP(min(so.date_content))
// 		FROM shop_itemgroups ig, sources_wcells wce, sources_sources so
// 		WHERE 
// 			wce.entity_id = :brendart_prop_id
// 			and wce.prop_id = :prop_id
// 			and ig.group_id in (${group_ids.join(",")})
// 			and ig.key_id = wce.key_id 
// 			and so.source_id = wce.source_id
// 	`, {...bind, prop_id})
// 	return date_content
// }
// const calcGroups = async (db, group_id) => {	
// 	const group_ids = await Shop.getAllGroupIds(db, group_id)
// 	return group_ids.length
// }




// const calcFilters = async (db, group_id) => {
// 	const groupids = []
// 	const top_id = await Shop.runGroupUp(db, group_id, async group => {
// 		if (group.self_filters) return group.group_id
// 	})
// 	if (top_id) groupids.push(top_id)

// 	await Shop.runGroupDown(db, group_id, group => {
// 		if (group.self_filters)	groupids.push(group.group_id)
// 	})
// 	if (!groupids.length) return 0
// 	const count = await db.col(`
// 		select count(distinct fi.prop_nick) from shop_filters fi
// 		where fi.group_id in (${groupids.join(',')})
// 	`)
// 	return count
// }
// const calcCounts = async (db, group_id) => {
// 	const bind = await Shop.getBind(db)
// 	const samples = await ShopAdmin.getSamplesUpByGroupId(db, group_id)	

// 	const {from, join, where} = await ShopAdmin.getWhereBySamples(db, samples)
// 	const counts = await db.fetch(`
// 		SELECT count(*) as poscount, count(distinct win.value_id) as modcount
// 		FROM ${from.join(', ')} ${join.join(' ')}
// 		WHERE ${where.join(' and ')}
// 	`, bind)
// 	return counts
// }
// const calcCounts = async (db, group_id) => {
// 	const bind = await Shop.getBind(db)
// 	const group_ids = await Shop.getAllGroupIds(db, group_id)
// 	if (!group_ids.length) return null

// 	// const samples = await ShopAdmin.getSamplesUpByGroupId(db, group_id)
// 	// const {from, join, where} = await ShopAdmin.getWhereBySamples(db, samples)

// 	const from = []	//key_id может повторться по группам
// 	const where = []
// 	from.push(`shop_itemgroups ig`)
// 	from.push(`sources_wvalues win`)
// 	//Находим позиции группы
// 	where.push(`ig.group_id in (${group_ids.join(',')})`)
// 	where.push(`win.key_id = ig.key_id`)
// 	where.push(`win.entity_id = :brendart_prop_id`)
// 	where.push(`win.prop_id = :brendmodel_prop_id`)

// 	const count = await db.fetch(`
// 		SELECT count(distinct win.key_id) as poscount, count(distinct win.value_id) as modcount
// 		FROM ${from.join(', ')}
// 		WHERE ${where.join(' and ')}
// 	`, bind)	

// 	return count
// }
const calcGroupWith = async (db, group_id, prop_nicks = []) => {
	const bind = await Shop.getBind(db)	

	const from = [`shop_allitemgroups ig`]	//key_id может повторться по группам :
	const where = []

	//Находим позиции группы
	where.push(`ig.group_id = ${group_id}`)

	let i = 0
	for (const prop_nick of prop_nicks) {
		const { prop_id } = await Shop.getPropByNick(db, prop_nick)
		if (!prop_id) return 0
		i++
		from.push(`sources_wcells w${i}`)
		where.push(`w${i}.key_id = ig.key_id`)
		where.push(`w${i}.entity_id = ${bind.brendart_prop_id}`)
		where.push(`w${i}.prop_id = ${prop_id}`)
	}	
	const count = await db.col(`
		SELECT count(distinct ig.key_id)
		FROM ${from.join(', ')}
		WHERE ${where.join(' and ')}
	`, {...bind, group_id})	

	return count
}
ShopAdmin.calcBrandWithoutFilters = async (db, prop_nicks = []) => {
	const bind = await Shop.getBind(db)
	const brandsnofilters = await db.allto('value_nick', `
		SELECT bva.value_nick, COUNT(DISTINCT t.key_id) AS nofilters
		FROM
		sources_values bva,
		(
			SELECT wva.value_id, wva.key_id, p.prop_id
			FROM		
					(
						SELECT 
							distinct gr.group_id, pr.prop_nick, pr.prop_id
						FROM 
							shop_groups gr, shop_filters fi, sources_props pr  
						
						WHERE 
							gr.self_filters = 1
							AND fi.group_id = gr.group_id
							AND (pr.prop_nick = fi.prop_nick)
							
						${prop_nicks.length ? `
							UNION ALL
						
							SELECT 
								gr.group_id, pr.prop_nick, pr.prop_id
							FROM 
								shop_groups gr, sources_props pr
							WHERE 
								pr.prop_nick IN ("${prop_nicks.join('","')}")
						` : ''}
						
					) p, 
					
					sources_wvalues wva, shop_allitemgroups ig
			WHERE			
						wva.entity_id = ${bind.brendart_prop_id}
						AND wva.prop_id = ${bind.brend_prop_id}
						AND wva.key_id = ig.key_id
						AND p.group_id = ig.group_id
		) t
		LEFT JOIN sources_wcells wce ON wce.key_id = t.key_id AND wce.entity_id = ${bind.brendart_prop_id} AND wce.prop_id = t.prop_id
		WHERE wce.prop_id IS NULL
		and bva.value_id = t.value_id
		GROUP BY t.value_id
	`)
	return brandsnofilters
}
ShopAdmin.calcSourceWithoutFilters = async (db, prop_nicks = []) => {	
	const bind = await Shop.getBind(db)
	const sourcesnofilters = await db.allto('source_id', `
		SELECT t.source_id, COUNT(DISTINCT t.key_id) AS nofilters
		FROM
			(
				SELECT win.source_id, win.key_id, p.prop_id
				FROM		
					(
						SELECT 
							distinct gr.group_id, pr.prop_nick, pr.prop_id
						FROM 
							shop_groups gr, shop_filters fi, sources_props pr  
						
						WHERE 
							gr.self_filters = 1
							AND fi.group_id = gr.group_id
							AND (pr.prop_nick = fi.prop_nick)
						
							${prop_nicks.length ? `
								UNION ALL
							
								SELECT 
									gr.group_id, pr.prop_nick, pr.prop_id
								FROM 
									shop_groups gr, sources_props pr
								WHERE 
									pr.prop_nick IN ("${prop_nicks.join('","')}")
							` : ''}
					) p, 
					win, 
					shop_allitemgroups ig
				WHERE			
					win.key_id = ig.key_id
					AND p.group_id = ig.group_id
			) t
		LEFT JOIN sources_wcells wce ON wce.key_id = t.key_id AND wce.entity_id = ${bind.brendart_prop_id} AND wce.prop_id = t.prop_id
		WHERE wce.prop_id IS NULL
		GROUP BY t.source_id
	`)
	return sourcesnofilters
}
ShopAdmin.calcAllWithoutFilters = async (db, prop_nicks = []) => {
	const bind = await Shop.getBind(db)
	const count = await db.col(`
		SELECT COUNT(distinct t.key_id) 
		FROM (
			SELECT ig.key_id, gp.group_id, gp.prop_nick, gp.prop_id 
			FROM 
				shop_allitemgroups ig, 
				(
					SELECT 
						gr.group_id, pr.prop_nick, pr.prop_id
					FROM 
						shop_groups gr, shop_filters fi, sources_props pr
					WHERE 
						gr.self_filters = 1
						AND fi.group_id = gr.group_id
						AND pr.prop_nick = fi.prop_nick
					${prop_nicks.length ? `
						UNION ALL
						SELECT 
							gr.group_id, pr.prop_nick, pr.prop_id
						FROM 
							shop_groups gr, sources_props pr
						WHERE 
							pr.prop_nick IN ("${prop_nicks.join('","')}")
					` : ''}
				) gp 
			WHERE gp.group_id = ig.group_id
		) t
		LEFT JOIN sources_wcells wce ON (wce.entity_id = ${bind.brendart_prop_id} AND wce.key_id = t.key_id AND wce.prop_id = t.prop_id)
		WHERE wce.prop_id IS null
	`)
	return count

	// rowgroup.withall = rowgroup.poscount - await db.col(`
	// 	SELECT COUNT(distinct t.key_id) 
	// 	FROM (SELECT 
	// 			ig.key_id, pr.prop_nick, pr.prop_id
	// 		FROM 
	// 			shop_allitemgroups ig, shop_groups gr, shop_filters fi, sources_props pr
	// 		WHERE 
	// 			gr.group_id = ig.group_id
	// 			AND gr.self_filters = 1
	// 			AND fi.group_id = ig.group_id
	// 			AND (pr.prop_nick = fi.prop_nick OR pr.prop_id IN (:brend_prop_id, :cena_prop_id, :name_prop_id, :img_prop_id, :descr_prop_id))
	// 		) t
	// 	LEFT JOIN sources_wcells wce ON (wce.entity_id = 1 AND wce.key_id = t.key_id AND wce.prop_id = t.prop_id)
	// 	WHERE wce.prop_id IS null
	// `, {...bind, brend_prop_id, cena_prop_id, name_prop_id, img_prop_id, descr_prop_id})
	// const count = await db.col(`
	// 	SELECT COUNT(distinct t.key_id) 
	// 	FROM (SELECT 
	// 			ig.key_id, pr.prop_nick, pr.prop_id
	// 		FROM 
	// 			shop_allitemgroups ig, shop_groups gr, shop_filters fi, sources_props pr
	// 		WHERE 
	// 			gr.group_id = ig.group_id
	// 			AND gr.self_filters = 1
	// 			AND fi.group_id = ig.group_id
	// 			AND pr.prop_nick = fi.prop_nick
	// 		) t
	// 	LEFT JOIN sources_wcells wce ON (wce.entity_id = 1 AND wce.key_id = t.key_id AND wce.prop_id = t.prop_id)
	// 	WHERE wce.prop_id IS null
	// `)
	// return count
	// const bind = await Shop.getBind(db)	

	// const from = [`sources_wcells wce`]	//key_id может повторться по группам
	// const where = [`wce.entity_id = :brendart_prop_id and wce.prop_id = wce.entity_id`]

	// //Находим позиции группы
	// where.push(`ig.group_id = :group_id`)

	// let i = 0
	// for (const prop_nick of prop_nicks) {
	// 	const { prop_id } = await Shop.getPropByNick(db, prop_nick)
	// 	if (!prop_id) return 0
	// 	i++
	// 	from.push(`sources_wcells w${i}`)
	// 	where.push(`w${i}.key_id = wce.key_id`)
	// 	where.push(`w${i}.entity_id = :brendart_prop_id`)
	// 	where.push(`w${i}.prop_id = ${prop_id}`)
	// }	
	// const count = await db.col(`
	// 	SELECT count(*)
	// 	FROM ${from.join(', ')}
	// 	WHERE ${where.join(' and ')}
	// `, {...bind, group_id})	

	// return count
}
// const calcWithFilters = async (db, group_id, prop_titles = []) => {
// 	const bind = await Shop.getBind(db)
	
// 	const samples = await ShopAdmin.getSamplesUpByGroupId(db, group_id)
// 	const {from, join, where} = await ShopAdmin.getWhereBySamples(db, samples)
// 	let i = 0
// 	for (const prop_title of prop_titles) {
// 		i++
// 		const { prop_id } = await Shop.getPropByNick(db, nicked(prop_title))
// 		if (!prop_id) continue
// 		join.push(`left join sources_wcells w${i} on (w${i}.entity_id = win.entity_id and w${i}.key_id = win.key_id and w${i}.prop_id = ${prop_id})`)
// 		where.push(`w${i}.key_id is not null`)
// 	}
// 	const count = await db.col(`
// 		SELECT count(distinct win.key_id)
// 		FROM ${from.join(', ')} ${join.join(' ')}
// 		WHERE ${where.join(' and ')}
// 	`, bind)

// 	return count

// 	// const rows = (await db.all(`
// 	// 	SELECT win.key_id, pr.prop_nick, nvl(wnum.number, val.value_nick) as nick
// 	// 	FROM ${from.join(', ')} ${join.join(' ')}
// 	// 		LEFT JOIN sources_wcells win2 on (win2.entity_id = win.entity_id and win2.key_id = win.key_id)
// 	// 		LEFT JOIN sources_wprops pr on (pr.prop_id = win2.prop_id)
// 	// 		LEFT JOIN sources_wnumbers wnum on (wnum.entity_id = win.entity_id and wnum.key_id = win.key_id and wnum.prop_id = win2.prop_id)
// 	// 		LEFT JOIN sources_wvalues wval on (wval.entity_id = win.entity_id and wval.key_id = win.key_id and wval.prop_id = win2.prop_id)
// 	// 		LEFT JOIN sources_values val on (val.value_id = wval.value_id)
// 	// 	WHERE ${where.join(' and ')} and (wnum.number is not null or wval.value_id is not null)
// 	// `, bind))



// 	// let groupids = []
// 	// await Shop.runGroupDown(db, group_id, (child) => {
// 	// 	groupids.push(child.group_id) //Список групп чьи фильтры надо удовлетворить
// 	// })
// 	// const list = Object.groupBy(rows, ({ key_id }) => key_id)
	
// 	// let count = 0
// 	// for (const key_id in list) {
// 	// 	list[key_id] = Object.groupBy(list[key_id], ({ prop_nick }) => prop_nick)
// 	// 	for (const prop_nick in list[key_id]) {
// 	// 		list[key_id][prop_nick] = list[key_id][prop_nick].map(row => row.nick)
// 	// 	}
// 	// 	const item = list[key_id] //Снимок позиции
// 	// 	const ids = (await Shop.samples.getGroupIdsByItem(db, item)).filter(id => ~groupids.indexOf(id))
// 	// 	count++
// 	// 	for (const group_id of ids) {
// 	// 		const top_id = await Shop.runGroupUp(db, group_id, async group => {
// 	// 			if (group.self_filters) return group.group_id
// 	// 		})
// 	// 		if (!top_id) continue
// 	// 		//const group = await ShopAdmin.getGroupById(db, top_id)
// 	// 		//if (!group.self_filters) continue
// 	// 		const filters = await ShopAdmin.getFiltersByGroupId(db, top_id)
// 	// 		if (filters.some(prop_nick => !item[prop_nick])) { //Какого-то фильтра, для какой-то группы нет
// 	// 			count--
// 	// 			break;
// 	// 		}
// 	// 	}
// 	// }
	
// 	// return count
// }

ShopAdmin.runGroupDown = async (db, group_id, func) => {
	const child_ids = await db.colAll(`select group_id from shop_groups where parent_id <=> :group_id`, {group_id})
	if (group_id) {
		const r = await func(group_id)
		if (r != null) return r
	}
	for (const child_id of child_ids) {
		const r = await ShopAdmin.runGroupDown(db, child_id, func)
		if (r != null) return r
	}
}
ShopAdmin.runGroupUp = async (db, group_id, func) => {
	if (!group_id) return
	const r = await func(group_id)
	if (r != null) return r
	const parent_id = await db.col(`select parent_id from shop_groups where group_id = :group_id`, {group_id})
	return ShopAdmin.runGroupUp(db, parent_id, func)
}
ShopAdmin.rebuildItems = async (db) => {
	const bind = await Shop.getBind(db)
	const image = await Shop.getPropByNick(db, 'images')
	const price = await Shop.getPropByNick(db, 'cena')
	await db.exec('DELETE FROM shop_items')
	await db.exec(`
		INSERT INTO shop_items (entity_id, key_id, value_id, source_id, ordain)
		SELECT w.entity_id, w.key_id, w.value_id, c.source_id,
			ROW_NUMBER() OVER (ORDER BY
				EXISTS (SELECT 1 FROM sources_wtexts i WHERE i.entity_id = w.entity_id
					AND i.key_id = w.key_id AND i.prop_id = :image AND i.text <> '') DESC,
				EXISTS (SELECT 1 FROM sources_wnumbers p WHERE p.entity_id = w.entity_id
					AND p.key_id = w.key_id AND p.prop_id = :price AND p.number IS NOT NULL) DESC,
				so.ordain, so.source_id, c.sheet_index, c.row_index, w.key_id, w.value_id)
		FROM sources_wvalues w
		JOIN sources_wcells c ON c.entity_id = w.entity_id AND c.key_id = w.key_id AND c.prop_id = w.prop_id
		JOIN sources_sources so ON so.source_id = c.source_id
		WHERE w.entity_id = :brendart_prop_id AND w.prop_id = :brendmodel_prop_id
	`, {...bind, image: image?.prop_id ?? null, price: price?.prop_id ?? null})
}

ShopAdmin.recalcIndexGroups = async (db, group_id = null, publish = false) => {
	console.time('recalcIndexGroups')
	try {
		await db.useTransaction(async tx => {
			if (publish) {
				await ShopAdmin.rebuildItems(tx)
			}
			await rebuildGroupLinks(tx, group_id)
		})
	} finally {
		console.timeEnd('recalcIndexGroups')
	}
}
const rebuildGroupLinks = async (db, group_id) => {
	group_id = group_id ? await db.col(`select parent_id from shop_groups where group_id = :group_id`, {group_id}) || null : null
	//const shop_allitemgroups = new BulkInserter(db.pool, 'shop_allitemgroups', ['group_id', 'key_id'], 1000, true);
	await ShopAdmin.runGroupDown(db, group_id, async (group_id) => {
		//await db.exec(`DELETE FROM shop_itemgroups WHERE group_id = :group_id`, {group_id})
		await db.exec(`DELETE FROM shop_allitemgroups WHERE group_id = :group_id`, {group_id})
		const parent_id = await db.col(`select parent_id from shop_groups where group_id = :group_id`, {group_id})
		const samples = await ShopAdmin.getSamplesByGroupId(db, group_id)
		const gw = await ShopAdmin.getWhereBySamples(db, samples) //win prop_id, key_id; hashs=[], partner = false и fulldef = false - без выборки ничего не показываем. У корня нет выборки и показываем true. Но для корня мы сюда не попадаем.
		const bind = await Shop.getBind(db)
		const key_ids = parent_id ? await db.exec(`
			INSERT INTO shop_allitemgroups (key_id, group_id)
			select key_id, ${group_id}
			from (
				SELECT distinct win.key_id
				FROM 
					shop_allitemgroups ig, ${gw.from.join(', ')}
					${gw.join.join(' ')}
				WHERE 
					ig.group_id = ${parent_id}
					and ig.key_id = win.key_id
					and ${gw.where.join(' and ')}
			) t
		`) : await db.exec(`
			INSERT INTO shop_allitemgroups (key_id, group_id)
			select key_id, ${group_id}
			from (SELECT distinct win.key_id
				FROM 
					${gw.from.join(', ')}
					${gw.join.join(' ')}
				WHERE 
					${gw.where.join(' and ')}
			) t
		`)
	})
	await ShopAdmin.runGroupDown(db, group_id, async (group_id) => {
		//Чтобы рассчитать нераспределённые позиции надо знать что вложенно в дочерние группы по этому следующая интерация
		await db.exec(`DELETE FROM shop_itemgroups WHERE group_id = :group_id`, {group_id})
		const key_ids = await db.exec(`
			insert into shop_itemgroups (key_id, group_id)
			SELECT igt.key_id, :group_id
			FROM shop_allitemgroups igt
				LEFT JOIN (
					SELECT ig.key_id -- распределённые позиции
					FROM shop_allitemgroups ig, shop_groups g
					WHERE ig.group_id = g.group_id
					AND g.parent_id = :group_id
				) c ON c.key_id = igt.key_id
			WHERE igt.group_id = :group_id AND c.key_id IS null -- нераспределённые позиции
		`, {group_id})
	})
}
// ShopAdmin.recalcIndexGroups = async (db, group_id = null) => {
	

// 	console.time('recalcIndexGroups')
	
// 	group_id = group_id ? await db.col(`select parent_id from shop_groups where group_id = :group_id`, {group_id}) || null : null

// 	const group_ids = await ShopAdmin.getAllGroupIds(db, group_id)
// 	if (!group_id) {
// 		await db.affectedRows(`DELETE FROM shop_itemgroups`)
// 		await db.affectedRows(`DELETE FROM shop_allitemgroups`)
// 	} else {
// 		await db.db.query(`DELETE FROM shop_itemgroups WHERE group_id in (?)`, [group_ids])
// 		await db.db.query(`DELETE FROM shop_allitemgroups WHERE group_id in (?)`, [group_ids])
// 	}
// 	const shop_itemgroups = new BulkInserter(db.pool, 'shop_itemgroups', ['group_id', 'key_id']);
// 	const shop_allitemgroups = new BulkInserter(db.pool, 'shop_allitemgroups', ['group_id', 'key_id'], 1000, true);
// 	//Если изменился родитель, изменились и вложенные группы
// 	for (const group_id of group_ids) {
// 		const key_ids = await ShopAdmin.getFreeKeyIdsBySamples(db, group_id) //Свободные позиции, которые не попадают во внутрение группы, те будут уже к своим группам преписаны


// 		for (const key_id of key_ids) {
// 			await shop_itemgroups.insert([group_id, key_id])
// 		}

// 		await ShopAdmin.runGroupUp(db, group_id, async (group_id) => {
// 			if (!~group_ids.indexOf(group_id)) return false //Выше заданных групп подниматься не надо
// 			for (const key_id of key_ids) {
// 				await shop_allitemgroups.insert([group_id, key_id])
// 			}
// 		})
// 	}
// 	await shop_itemgroups.flush()
// 	await shop_allitemgroups.flush()

	
// 	console.timeEnd('recalcIndexGroups')
// }

// ShopAdmin.recalcIndexGroups = async (db, group_id) => {
	
// 	console.time('recalcIndexGroups')
// 	//const group_ids = await ShopAdmin.getAllGroupIds(db, group_id)

// 	const top_ids = group_id ? [group_id] : await db.colAll(`SELECT group_id from shop_groups where parent_id is null`)

// 	if (!group_id) {
// 		await db.affectedRows(`TRUNCATE shop_itemgroups`)
// 		await db.affectedRows(`TRUNCATE shop_allitemgroups`)
// 	} else {
// 		await db.db.query(`DELETE FROM shop_itemgroups WHERE group_id in (?)`, [group_ids])
// 		await db.db.query(`DELETE FROM shop_allitemgroups WHERE group_id in (?)`, [group_ids])
// 	}
// 	const shop_itemgroups = new BulkInserter(db.pool, 'shop_itemgroups', ['group_id', 'key_id']);


// 	for (const top_id of top_ids) {
// 		await Shop.runGroupDown(db, top_id, group_id => {

// 		})
// 		const { key_ids } = await ShopAdmin.getFreeKeyIds(db, group_id) //Свободные позиции, которые не попадают во внутрение группы, те будут уже к своим группам преписаны
// 		for (const key_id of key_ids) {
// 			await shop_itemgroups.insert([group_id, key_id])
// 		}
// 	}

// 	//Если изменился родитель, изменились и вложенные группы
// 	// for (const group_id of group_ids) {
// 	// 	const { key_ids } = await ShopAdmin.getFreeKeyIds(db, group_id) //Свободные позиции, которые не попадают во внутрение группы, те будут уже к своим группам преписаны
// 	// 	for (const key_id of key_ids) {
// 	// 		await shop_itemgroups.insert([group_id, key_id])
// 	// 	}
// 	// }
// 	await shop_itemgroups.flush()
// 	console.timeEnd('recalcIndexGroups')
// }
ShopAdmin.recalcChangeGroups = async (db, group_id) => { //Нужно добавить в /rest.js
	await ShopAdmin.recalcIndexGroups(db, group_id, !group_id)
}

ShopAdmin.getFiltersByGroupId = async (db, group_id) => {
	if (!group_id) return []
	const group = await ShopAdmin.getGroupById(db, group_id)
	if (!group.self_filters) return ShopAdmin.getFiltersByGroupId(db, group.parent_id)
	const filters = await db.colAll(`
		SELECT fi.prop_nick FROM shop_filters fi
		WHERE fi.group_id = :group_id
	`, {group_id})
	/*
		[prop_nick]
	*/
	return filters
}
ShopAdmin.reorderGroups = async (db) => {
	const list = await db.colAll(`
		SELECT group_id
		FROM shop_groups
		ORDER BY ordain
	`)
	let ordain = 0
	const promises = []
	for (const group_id of list) {
		ordain = ordain + 2
		const r = db.exec(`
			UPDATE shop_groups
			SET ordain = :ordain
			WHERE group_id = :group_id
		`, {ordain, group_id})
		promises.push(r)
	}
	return Promise.all(promises)
}
// ShopAdmin.getFreeKeyIds = async (db, parent_id, hashs = [], limit = false) => {
// 	const bind = await Shop.getBind(db)
// 	if (parent_id) {
// 		const group = await Shop.getGroupById(db, parent_id)
// 		const child_ids = group.child_ids
// 		const key_ids = await db.colAll(`
// 			SELECT ig.key_id 
// 			FROM sources_witems it, shop_allitemgroups ig
// 			${child_ids.map(child_id => `LEFT JOIN shop_allitemgroups ig${child_id} ON (ig${child_id}.key_id = wce.key_id AND ig${child_id}.group_id = ${child_id})`).join(' ')}
// 			WHERE ig.group_id = :parent_id
// 			and it.key_id = ig.key_id and it.entity_id = :brendart_prop_id
// 			and (${hashs.map(hash => 'it.search like "% ' + hash.join('%" and it.search like "% ') + '%"').join(' or ') || '1 = 1'}) 
// 			${child_ids.map(child_id => `AND ig${child_id}.key_id IS NULL`).join(' ')}	
// 			${limit ? 'LIMIT ' + limit : ''}
// 		`, {...bind, parent_id})
// 		const poscount = await db.colAll(`
// 			SELECT count(*) 
// 			FROM sources_witems it, shop_allitemgroups ig
// 			${child_ids.map(child_id => `LEFT JOIN shop_allitemgroups ig${child_id} ON (ig${child_id}.key_id = wce.key_id AND ig${child_id}.group_id = ${child_id})`).join(' ')}
// 			WHERE ig.group_id = :parent_id
// 			and it.key_id = ig.key_id and it.entity_id = :brendart_prop_id
// 			and (${hashs.map(hash => 'it.search like "% ' + hash.join('%" and it.search like "% ') + '%"').join(' or ') || '1 = 1'}) 
// 			${child_ids.map(child_id => `AND ig${child_id}.key_id IS NULL`).join(' ')}
// 		`, bind)
// 		return {key_ids, poscount}
// 	} else {
// 		const child_ids = await db.colAll(`select group_id from shop_groups where parent_id is null`)
// 		const key_ids = await db.colAll(`
// 			SELECT it.key_id 
// 			FROM sources_witems it
// 			${child_ids.map(child_id => `LEFT JOIN shop_allitemgroups ig${child_id} ON (ig${child_id}.key_id = it.key_id AND ig${child_id}.group_id = ${child_id})`).join(' ')}
// 			WHERE it.entity_id = 1 
// 			and it.search != ''
// 			and (${hashs.map(hash => 'it.search like "% ' + hash.join('%" and it.search like "% ') + '%"').join(' or ') || '1 = 1'}) 
// 			${child_ids.map(child_id => `AND ig${child_id}.key_id IS NULL`).join(' ')}	
// 			${limit ? 'LIMIT ' + limit : ''}
// 		`)
// 		const poscount = await db.colAll(`
// 			SELECT count(*)
// 			FROM sources_witems it
// 			${child_ids.map(child_id => `LEFT JOIN shop_allitemgroups ig${child_id} ON (ig${child_id}.key_id = it.key_id AND ig${child_id}.group_id = ${child_id})`).join(' ')}
// 			WHERE it.entity_id = 1 
// 			and it.search != ''
// 			and (${hashs.map(hash => 'it.search like "% ' + hash.join('%" and it.search like "% ') + '%"').join(' or ') || '1 = 1'}) 
// 			${child_ids.map(child_id => `AND ig${child_id}.key_id IS NULL`).join(' ')}	
// 		`)
// 		return {key_ids, poscount}
// 	}
// }
ShopAdmin.getFreeKeyIdsByGroupIndex = async (db, group_id = null, hashs = [], limit = false) => {
	const bind = await Shop.getBind(db)
	const searchCondition = matchItems(hashs) || '1 = 1'
	if (!group_id) {
		const child_ids = await db.colAll(`select group_id from shop_groups where parent_id is null`)
		const key_ids = await db.colAll(`
			SELECT it.key_id 
			FROM sources_witems it
			${child_ids.map(child_id => `LEFT JOIN shop_allitemgroups ig${child_id} ON (ig${child_id}.key_id = it.key_id AND ig${child_id}.group_id = ${child_id})`).join(' ')}
			WHERE it.entity_id = ${bind.brendart_prop_id}
			and it.search != ''
			and (${searchCondition})
			${child_ids.map(child_id => `AND ig${child_id}.key_id IS NULL`).join(' ')}	
			${limit ? 'LIMIT ' + limit : ''}
		`)
		const poscount = await db.colAll(`
			SELECT count(*)
			FROM sources_witems it
			${child_ids.map(child_id => `LEFT JOIN shop_allitemgroups ig${child_id} ON (ig${child_id}.key_id = it.key_id AND ig${child_id}.group_id = ${child_id})`).join(' ')}
			WHERE it.entity_id = ${bind.brendart_prop_id}
			and it.search != ''
			and (${searchCondition})
			${child_ids.map(child_id => `AND ig${child_id}.key_id IS NULL`).join(' ')}	
		`)
		return {key_ids, poscount}
	} else {
		const key_ids = await db.colAll(`
			SELECT ig.key_id
			FROM shop_itemgroups ig, sources_witems it
			WHERE ig.group_id = ${group_id}
			and it.key_id = ig.key_id 
			and it.entity_id = ${bind.brendart_prop_id}
			and (${searchCondition})
			${limit ? 'LIMIT ' + limit : ''}
		`)



		const poscount = await db.col(`
			SELECT 
				COUNT(*)
			FROM sources_wvalues wva, shop_itemgroups ig, sources_witems it
			WHERE ig.group_id = ${group_id}
			and it.key_id = ig.key_id 
			and it.entity_id = ${bind.brendart_prop_id}
			and wva.entity_id = it.entity_id 
			and wva.prop_id = ${bind.brendmodel_prop_id}
			and wva.key_id = ig.key_id
			and (${searchCondition})
		`)
		return {poscount, key_ids}
	}
	
}
ShopAdmin.getTable = async (db, items) => {
	const table = {
		prop_ids: [],
		key_ids: [],
		head: [],
		rows: []
	}
	const headid = {}
	const key_ids = []
	for (const key_id in items) {
		key_ids.push(key_id)
		for (const prop_id in items[key_id]){
			headid[prop_id] ??= true
		}
	}
	const proplist = Object.keys(headid)
	if (!proplist.length) return table
	const props = await db.all(`
		select prop_id, prop_title
		from sources_wprops 
		where prop_id in (${proplist.join(',')})
		order by ordain
	`)
	let index = 0
	for (const prop of props) {
		prop.index = index++
	}

	const propids = Object.groupBy(props, prop => prop.prop_id)
	const rows = []
	
	for (const key_id in items) {
		const row = []
		row.length = index
		row.fill('')
		for (const prop_id in items[key_id]){
			row[propids[prop_id][0].index] = items[key_id][prop_id]
		}
		
		rows.push(row)
	}
	
	table.prop_ids = proplist
	table.key_ids = key_ids
	table.head = props.map(prop => prop.prop_title)
	table.rows = rows
	
	return table
}

// Самостоятельная правка Shop больше не меняет даты подготовки Sources.
ShopAdmin.restat = (force = false) => Recalc.run(async db => {
	if (!force && await db.col('SELECT 1 FROM shop_stat WHERE year = YEAR(NOW()) AND month = MONTH(NOW())')) return
	await db.withTransaction(tx => tx.exec('CALL shop_recalcStat()'))
})

ShopAdmin.scheduleDailyRestat = (time = '01:09') => {
	const check = () => ShopAdmin.restat()
	scheduleWeekTask(time, check, [1,2,3,4,5,6,7])
	check().catch(error => console.error('ShopAdmin.restat', error))
}

ShopAdmin.getFreeTableByGroupIndex = async (db, group_id = null, hashs = [], count = 20) => {
	const ans = {poscount:0, modcount:0, head: [], rows:[], indexes:{}}

	
	const {key_ids, poscount, modcount} = await ShopAdmin.getFreeKeyIdsByGroupIndex(db, group_id, hashs, count)

	
	ans.poscount = poscount
	ans.modcount = modcount
	if (!ans.poscount) return ans
	
	const items = await ShopAdmin.getItems(db, key_ids)

	const table = await ShopAdmin.getTable(db, items)
	
	ans.head = table.head
	ans.rows = table.rows
	ans.indexes = Object.fromEntries(ans.head.map((value,i) => [nicked(value), i]))

	return ans
}

ShopAdmin.getFreeKeyIdsBySamples = async (db, group_id = null, hashs = [], limit = false) => {
	/*
		Дай позиции, которые есть в родительской группе и нет во вложенных в другие дочерние группы	
		Родительская группа может быть null, тогда все что есть позиции
	*/
	const bind = await Shop.getBind(db)

	const samples = await ShopAdmin.getSamplesUpByGroupId(db, group_id)

	
	const gw = await ShopAdmin.getWhereBySamples(db, samples, hashs, false, group_id ? false : true) 
	//Если корень и нет samples то вязть всё, если группа и нет samples то пусто
	const childs = await db.colAll(`select group_id from shop_groups where parent_id <=> :group_id`, {group_id})
	
	let childsamples = []
	for (const child_id of childs) { //Исключаем позиции подгрупп
		const child = await ShopAdmin.getGroupById(db, child_id)
		const samples = await ShopAdmin.getSamplesByGroupId(db, child_id)
		childsamples.push(...samples)
	}
	/*
		Выборка позиций samples (всё кроме указанного)
		Надо из этой выборки исключить childsamples
	*/
	const cw = await ShopAdmin.getWhereBySamples(db, childsamples, hashs, false, false)	
	
	//В wvalues хранятся строчки для каждого multi_index и могут два значения подойти, тогда key_id повторится
	const key_ids = await db.colAll(`
		SELECT distinct win.key_id
		FROM 
			${gw.from.join(', ')}
			${gw.join.join(' ')}
		WHERE 
			${gw.where.join(' and ')}
			and win.key_id not in (
				SELECT win.key_id
				FROM 
					${cw.from.join(', ')}
					${cw.join.join(' ')}
				WHERE 
					${cw.where.join(' and ')}
			)
		${limit ? 'LIMIT ' + limit : ''}
	`, bind)

	
	return key_ids
}
ShopAdmin.getFreeTable = async (db, group_id = null, hashs = []) => {
	const ans = {poscount:0, modcount:0, head: [], rows:[]}

	// 


	// const samples = await ShopAdmin.getSamplesUpByGroupId(db, group_id)
	// const gw = await ShopAdmin.getWhereBySamples(db, samples, hashs, false, group_id ? false : true) //Если корень и нет samples то вязть всё, если группа и нет samples то пусто

	// const childs = group_id ? (await ShopAdmin.getGroupById(db, group_id)).childs : await db.colAll(`select group_id from shop_groups where parent_id <=> :group_id`, {group_id})
	
	// let childsamples = []
	// for (const child_id of childs) { //Исключаем позиции подгрупп
	// 	const child = await ShopAdmin.getGroupById(db, child_id)
	// 	const marks = []		
	// 	const samples = await ShopAdmin.getSamplesByGroupId(db, child_id)
	// 	//if (samples.length)	
	// 	childsamples.push(...samples)

	// }

	// /*
	// 	Выборка позиций samples (всё кроме указанного)
	// 	Надо из этой выборки исключить childsamples
	// */
	// const cw = await ShopAdmin.getWhereBySamples(db, childsamples, hashs, false, false)	
	
	const {key_ids, poscount, modcount} = await ShopAdmin.getFreeKeyIds(db, group_id, hashs, 20)
	
	ans.poscount = poscount
	ans.modcount = modcount
	if (!ans.poscount) return ans
	
	
	
	const freeitems = await ShopAdmin.getItems(db, key_ids)
	const headid = {}
	for (const key_id in freeitems) {
		for (const prop_id in freeitems[key_id]){
			headid[prop_id] ??= true
		}
	}
	const props = await db.all(`
		select prop_id, prop_title
		from sources_wprops 
		where prop_id in (${Object.keys(headid).join(',')})
		order by ordain
	`)
	let index = 0
	for (const prop of props) {
		prop.index = index++
	}

	const propids = Object.groupBy(props, prop => prop.prop_id)
	const rows = []
	for (const key_id in freeitems) {
		const row = []
		row.length = index
		row.fill('')
		for (const prop_id in freeitems[key_id]){
			row[propids[prop_id][0].index] = freeitems[key_id][prop_id]
		}
		rows.push(row)
	}
	ans.head = props.map(prop => prop.prop_title)
	ans.rows = rows
	return ans
}
ShopAdmin.getItems = async (db, key_ids) => {
	if (!key_ids.length) return []
	const bind = await Shop.getBind(db)
	const itemprops = await db.all(`
		SELECT 
			win.key_id,
			pr.prop_id,
			pr.scale,
			va.value_title, 
			wn.number,
			
			CASE
			 	WHEN LENGTH(wt.text) <= 31 THEN REGEXP_REPLACE(wt.text, '<[^>]+>', ' ')
			 	ELSE CONCAT(TRIM(LEFT(REGEXP_REPLACE(wt.text, '<[^>]+>', ' '), 30)), '…')
			END as text

			
			-- CASE
			-- 	WHEN pr.type = 'value' THEN ce.nick
			-- 	ELSE null
			-- END AS nick,
			-- LEFT(wt.text, 10) as text
		FROM sources_wprops pr, sources_wcells win
			left join sources_wvalues wv on (wv.entity_id = win.entity_id and wv.key_id = win.key_id and wv.prop_id = win.prop_id)
			left join sources_values va on (va.value_id = wv.value_id) 
			left join sources_wnumbers wn on (wn.entity_id = win.entity_id and wn.key_id = win.key_id and wn.prop_id = win.prop_id)
			left join sources_wtexts wt on (wt.entity_id = win.entity_id and wt.key_id = win.key_id and wt.prop_id = win.prop_id)
			
		WHERE win.entity_id = ${bind.brendart_prop_id}
			and pr.prop_id = win.prop_id
			-- and (wn.number is not null or wv.value_id is not null)
			and win.key_id in (${key_ids.join(',')})
		ORDER BY win.source_id, win.sheet_index, win.row_index
	`)

	
	const items = Object.groupBy(itemprops, row => row.key_id)
	for (const key_id in items) {
		const more = Object.groupBy(items[key_id], row => row.prop_id)
		for (const prop_id in more) {
			if (more[prop_id][0].number !== null) {
				more[prop_id] = more[prop_id].map(row => row.number / 10 ** row.scale).join(', ')
			} else if (more[prop_id][0].value_title !== null) {
				more[prop_id] = more[prop_id].map(row => row.value_title).join(', ')
			} else {
				more[prop_id] = more[prop_id].map(row => row.text).join(', ')
			}
		}
		items[key_id] = more
	}
	
	return items
}
// ShopAdmin.getItemsValues = async (db, key_ids, bind) => {
// 	if (!key_ids.length) return []
// 	const itemprops = await db.all(`
// 		SELECT 
// 			win.key_id,
// 			pr.prop_id,
// 			va.value_title
// 		FROM sources_wcells win, 
// 			sources_wvalues wv,
// 			sources_values va,
// 			sources_wprops pr
// 		WHERE win.entity_id = :brendart_prop_id

// 			and wv.entity_id = win.entity_id
// 			and wv.key_id = win.key_id
// 			and wv.prop_id = win.prop_id

// 			and pr.prop_id = win.prop_id
// 			and va.value_id = wv.value_id

// 			and win.key_id in (${key_ids.join(',')})
// 		ORDER BY win.source_id, win.sheet_index, win.row_index
// 	`, bind)
	
// 	const items = Object.groupBy(itemprops, row => row.key_id)
// 	for (const key_id in items) {
// 		const more = Object.groupBy(items[key_id], row => row.prop_id)
// 		for (const prop_id in more) {
// 			const myvals = more[prop_id].map(row => row.value_title).join(', ')
// 			more[prop_id] = myvals
// 		}
// 		items[key_id] = more
// 	}
// 	return items
// }
ShopAdmin.reorderFilters = async (db) => {
	const list = await db.all(`
		SELECT group_id, prop_nick
		FROM shop_filters
		ORDER BY ordain
	`)
	let ordain = 0
	const promises = []
	for (const {group_id, prop_nick} of list) {
		ordain = ordain + 2
		const r = db.exec(`
			UPDATE shop_filters
			SET ordain = :ordain
			WHERE group_id = :group_id and prop_nick = :prop_nick
		`, {ordain, group_id, prop_nick})
		promises.push(r)
	}
	return Promise.all(promises)
}
ShopAdmin.reorderCards = async (db) => {
	const list = await db.all(`
		SELECT group_id, prop_nick
		FROM shop_cards
		ORDER BY ordain
	`)
	let ordain = 0
	const promises = []
	for (const {group_id, prop_nick} of list) {
		ordain = ordain + 2
		const r = db.exec(`
			UPDATE shop_cards
			SET ordain = :ordain
			WHERE group_id = :group_id and prop_nick = :prop_nick
		`, {ordain, group_id, prop_nick})
		promises.push(r)
	}
	return Promise.all(promises)
}



ShopAdmin.samples = {} //depricated расчёт интересный по выборке без использования кэша групп
ShopAdmin.samples.getFreeGroupNicksByItem = async (db, item) => { //depricated last значит группы где этот товар является нераспределённым
	//const group_ids = await db.colAll(`SELECT distinct group_id from shop_itemgroups where key_id = item.key_id`)
	const group_ids = await ShopAdmin.samples.getGroupIdsByItem(db, item)


	let group_nicks = []
	for (const group_id of group_ids) {
		if (!await Shop.isInRootById(db, group_id)) continue
		if (!await Shop.runGroupDown(db, group_id, (child) => {
			if (group_id == child.group_id) return
			if (~group_ids.indexOf(child.group_id)) return true //Есть какая-то более вложенная группа
		})) {
			const group = await Shop.getGroupById(db, group_id)
			group_nicks.push(group.group_nick) //Если внутри группы не нашли других
		}
	}
	return group_nicks
}
ShopAdmin.samples.getGroupIdsByItem = async (db, item) => {
	/*
		item = {
			'cena':[nick, nick]
		}
	*/
	const all_group_ids = await Shop.getAllGroupIds(db)
	const group_ids = []
	for (const group_id of all_group_ids) {
		const samples = await ShopAdmin.getSamplesUpByGroupId(db, group_id)
		if (!ShopAdmin.samples.isItemSamples(item, samples)) continue;

		group_ids.push(group_id)
	}
	return group_ids
}
ShopAdmin.samples.isItemSamples = (item, samples) => {
	
	for (const sample of samples) {
		let r = false
		for (const prop_nick in sample) {
			if (typeof(sample[prop_nick]) == 'object') {
				if (!item[prop_nick]) {
					r = false
					break
				}
				if (item[prop_nick].some(nick => sample[prop_nick][nick])) {
					r = true
					continue
				} else {
					r = false
					break
				}
			} else if (sample[prop_nick] == 'any'){

				if (item[prop_nick]) {
					r = true
					continue
				} else {
					r = false
					break
				}
			} else if (sample[prop_nick] == 'empty'){
				if (item[prop_nick]) {
					r = false
					break
				} else {
					r = true
					continue
				}
			}

		}
		if (r) return true
	}
}
