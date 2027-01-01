import Rest from "@atee/rest"
import Db from "/-db/Db.js"

const rest = new Rest()
const checkTimeout = 2000
let pending
let acquiring = false

// mysql2 не отменяет ожидание в очереди. Оставляем в ней не более одной проверки.
async function checkConnection(pool) {
	acquiring = true
	let conn
	try {
		conn = await pool.getConnection()
	} catch {
		pending?.finish(false)
		return
	} finally {
		acquiring = false
	}

	const check = pending
	if (!check) return conn.release()
	check.conn = conn
	try {
		const [rows] = await conn.query('SELECT 1 AS ready')
		check.finish(rows[0].ready === 1)
	} catch {
		check.finish(false)
	} finally {
		if (check.conn) conn.release()
	}
}

function available(pool) {
	if (!pool) return false
	if (pending) return pending.promise
	const check = {}
	check.promise = new Promise(resolve => {
		const timer = setTimeout(() => {
			// Уничтожаем только соединение, выделенное для зависшей проверки.
			check.conn?.destroy()
			check.conn = null
			check.finish(false)
		}, checkTimeout)
		check.finish = ready => {
			if (pending !== check) return
			clearTimeout(timer)
			pending = null
			resolve(ready)
		}
	})
	pending = check
	if (!acquiring) checkConnection(pool)
	return check.promise
}

rest.addVariable('dbInstance', () => new Db().connect())
rest.addVariable('isdb', async view => {
	const db = await view.get('dbInstance')
	return await available(db?.pool) ? db : false
})
rest.addVariable('db', async view => {
	const db = await view.get('dbInstance')
	if (db?.pool) return db
	return view.err('Нет соединения с базой данных!', 503, true)
})

export default rest
