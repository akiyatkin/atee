const yml = {}
export default yml

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }
const xml = value => String(value).replace(/[&<>"']/g, char => entities[char])
const currency = 'RUB'
const link = (data, env, type, nick) => {
	const query = data.partner ? '?theme=partner=' + encodeURIComponent(data.partner.title) : ''
	return xml('https://' + env.host + env.shop.root_path + '/' + type + '/' + encodeURIComponent(nick) + query)
}

yml.ROOT = (data, env) => `<?xml version="1.0" encoding="UTF-8"?>
<yml_catalog date="${new Date().toISOString()}">
<shop>
	<name>${xml(env.shop.name || env.host)}</name>
	<company>${xml(env.shop.company || env.host)}</company>
	<url>https://${xml(env.host)}</url>
	<email>${xml(env.email || '')}</email>
	<currencies>
		<currency id="${currency}" rate="1"/>
	</currencies>
	<categories>
		${data.group_nicks.map(group_nick => yml.category(data, env, group_nick)).join('')}
	</categories>
	<offers>
 		${data.list.map(plop => yml.showOffer(data, env, plop)).join('')}
 	</offers>
 	<collections>
 		${data.group_nicks.map(group_nick => yml.collection(data, env, group_nick)).join('')}
 	</collections>


 </shop>
 </yml_catalog>
`


const showParentId = (parent_id) => parent_id ? ` parentId="${xml(parent_id)}"` : ''
yml.category = (data, env, group_nick, group = data.groups[group_nick]) => `
	<category id="${xml(group.group_id)}" ${showParentId(group.parent_id)}>${xml(group.group_title)}</category>
`
yml.collection = (data, env, group_nick, group = data.groups[group_nick]) => `
	<collection id="${xml(group.group_nick)}">
		<name>${xml(group.group_title)}</name>
		${yml.description(data, env, data.group_descriptions[group.group_nick])}
		${yml.picture(data, env, data.group_icons[group.group_nick])}
		<url>${link(data, env, 'group', group.group_nick)}</url>
	</collection>
`
yml.description = (data, env, description) => yml.des(description)
yml.picture = (data, env, icon) => !icon ? '' : `
	<picture>${xml(icon)}</picture>
`
yml.collectionid = (data, env, group_nick) => `
	<collectionId>${xml(group_nick)}</collectionId>
`
yml.url = (data, env, plop) => `
	<url>${link(data, env, 'item', plop.brendmodel_nick)}</url>
`

yml.price = (data, env, plop) => `
	<price>${xml(plop.cena_title)}</price>
`
yml.oldprice = (data, env, plop) => !plop['staraya-cena_title'] ? '' : `
	<oldprice>${xml(plop['staraya-cena_title'])}</oldprice>
`

yml.showOffer = (data, env, plop) => `
	<offer type="vendor.model" id="${xml(plop.brendmodel_nick)}" available="true">
		${yml.url(data, env, plop)}
		<model>${xml(plop.naimenovanie_title || plop.model_title || plop.brendmodel_title)}</model>
		${yml.price(data, env, plop)}
		${plop.group_nicks.map(group_nick => yml.collectionid(data, env, group_nick)).join('')}
		${yml.oldprice(data, env, plop)}
		<currencyId>${currency}</currencyId>
		<typePrefix>${xml(data.groups[plop.group_nicks.at(-1)].group_title)}</typePrefix>
		<categoryId>${xml(plop.group_nicks.length > 1 ? data.groups[plop.group_nicks.at(-1)].group_id : plop.group_ids[0])}</categoryId>
		${plop.images_title ? yml.image(plop.images_title) : ''}
		${yml.brand(data, env, plop)}
		${yml.des(plop.opisanie_title)}
		${yml.article(data, env, plop)}
		${yml.nalichie(data, env, plop)}
	</offer>
`
yml.article = (data, env, plop) => !plop.model_title ? '' : `<param name="Артикул">${xml(plop.model_title)}</param>`
yml.nalichie = (data, env, plop) => !plop.nalichie_title ? '' : `<param name="Акция">${xml(plop.nalichie_title)}</param>`
yml.brand = (data, env, plop) => !plop.brend_title ? '' : `<vendor>${xml(plop.brend_title)}</vendor>`
yml.des = (des) => des ? `
	<description><![CDATA[
		${String(des).replaceAll(']]>', ']]]]><![CDATA[>')}
	]]></description>
` : ''

yml.param = (par) => `
	<param name="${xml(par[0])}">${xml(par[1])}</param>
`
yml.image = (src) => `
	<picture>${xml(src)}</picture>
`
