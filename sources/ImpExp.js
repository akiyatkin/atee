import BulkInserter from "./BulkInserter.js"
const ImpExp = {}
export default ImpExp


ImpExp.export = async (db, tables) => {
	const dump = {}
	for (const table of tables) {
		dump[table] = await db.all(`SELECT * FROM ${table}`)	
	}

	return `
	<textarea style="width: 100%;" rows="10" id="impextcontainer"></textarea>
	<script type="module">
		const dump = ${JSON.stringify(dump)}		
	    document.getElementById('impextcontainer').textContent = JSON.stringify(dump)
	</script>

`
}
// ImpExp.convertISODateToMySQL = (isoDateString) => {
//     const date = new Date(isoDateString);
//     return date.toISOString().slice(0, 19).replace('T', ' ');
//     // Результат: "2025-09-12 16:35:10"
// }
ImpExp.convertISODateToMySQL = (isoDateString, offsetHours = 4, offsetMinutes = 0) => {
	if (!isoDateString) return null;
    const date = new Date(isoDateString);
    
    // Добавляем смещение к UTC времени
    date.setHours(date.getHours() + offsetHours);
    date.setMinutes(date.getMinutes() + offsetMinutes);
    
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    const hours = String(date.getUTCHours()).padStart(2, '0');
    const minutes = String(date.getUTCMinutes()).padStart(2, '0');
    const seconds = String(date.getUTCSeconds()).padStart(2, '0');
    
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
}

const columns = row => Object.keys(row).filter(key => !key.startsWith('.'))

ImpExp.read = async (view, tables) => {
	const json = await view.get('json#required')
	let data
	try {
		data = JSON.parse(json)
	} catch {
		return view.err('Данные не распознаны')
	}
	const dump = {}
	for (const table of tables) {
		const rows = data?.[table]
		if (!Array.isArray(rows)) return view.err('Ошибка: не найдены данные для ' + table)
		const keys = columns(rows[0] ?? {})
		if (rows.length && (!keys.length || keys.some(key => !/^\w+$/.test(key)) ||
			rows.some(row => !row || typeof row !== 'object' || Array.isArray(row) || !keys.every(key => Object.hasOwn(row, key))))) {
			return view.err('Некорректные строки в ' + table)
		}
		dump[table] = rows
	}
	return dump
}

// На соединении транзакции вызывающего кода. Имена таблиц отобраны в read.
ImpExp.import = async (db, dump) => {
	if (!db.inTransaction) throw Error('Для импорта нужна транзакция')
	const conn = db.pool
	try {
		await conn.query('SET FOREIGN_KEY_CHECKS = 0')
		for (const [table, rows] of Object.entries(dump)) {
			await conn.query('DELETE FROM ' + table)
			if (!rows.length) continue
			const keys = columns(rows[0])
			const bulk = new BulkInserter(conn, table, keys)
			for (const row of rows) await bulk.insert(keys.map(key => {
				const value = row[key]
				if (value?.type === 'Buffer') return value.data[0]
				return key.startsWith('date_') ? ImpExp.convertISODateToMySQL(value) : value
			}))
			await bulk.flush()
		}
	} finally {
		try {
			await conn.query('SET FOREIGN_KEY_CHECKS = 1')
		} catch (error) {
			conn.destroy()
			throw error
		}
	}
}
