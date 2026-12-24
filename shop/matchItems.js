// Слова нормализованы через nicked. Внутри группы нужны все префиксы, между группами — ИЛИ.
export default function matchItems(hashs, alias = 'it') {
	if (alias !== 'it' && alias !== 'wit') throw new TypeError('Неизвестный алиас sources_witems')
	return hashs.map(words => {
		if (!words.length || words.some(word => typeof word !== 'string' || !/^[a-z0-9]+$/.test(word))) {
			throw new TypeError('Ожидались нормализованные слова поиска')
		}
		const query = words.map(word => '+' + word + '*').join(' ')
		return `MATCH(${alias}.search) AGAINST ('${query}' IN BOOLEAN MODE)`
	}).join(' OR ')
}
