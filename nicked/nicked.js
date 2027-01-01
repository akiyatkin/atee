const ru = {
	'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd',
	'е': 'e', 'ё': 'e', 'ж': 'j', 'з': 'z', 'и': 'i', 'й': 'y',
	'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o',
	'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u',
	'ф': 'f', 'х': 'h', 'ц': 'c', 'ч': 'ch', 'ш': 'sh',
	'щ': 'sh', 'ы': 'y', 'э': 'e', 'ю': 'yu', 'я': 'ya',
	'²': 2,'³':3
}
export const nicked = str => {
	if (typeof str == 'number') str = String(str)
	if (!str) return ''
	// Ъ и Ь исчезают внутри слова, остальные разделители дают один дефис.
	return str.replace(/\+/g, 'p').toLowerCase()
		.replace(/[а-яё²³]/g, ch => ru[ch] ?? '')
		.replace(/[\W_]+/g, '-').replace(/^-|-$/g, '')
}
export default nicked
