// Слова нормализованы через nicked. Внутри группы нужны все префиксы, между группами — ИЛИ.
export default function matchItems(hashs, alias = 'it') {
	if (alias !== 'it' && alias !== 'wit') throw new TypeError('Неизвестный алиас sources_witems')
	return hashs.map(words => {
		if (!words.length || words.some(word => typeof word !== 'string' || !/^[a-z0-9]+$/.test(word))) {
			throw new TypeError('Ожидались нормализованные слова поиска')
		}
		const long = words.filter(word => word.length >= 3)
		const conditions = []
		if (long.length) {
			const query = long.map(word => '+' + word + '*').join(' ')
			conditions.push(`MATCH(${alias}.search) AGAINST ('${query}' IN BOOLEAN MODE)`)
		}
		for (const word of words) {
			if (word.length < 3) conditions.push(`${alias}.search LIKE '% ${word}%'`)
		}
		return conditions.length === 1 ? conditions[0] : '(' + conditions.join(' AND ') + ')'
	}).join(' OR ')
}
