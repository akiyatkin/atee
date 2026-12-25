class BulkInserter {
	constructor(connpool, tableName, columns, batchSize = 500, onDuplicateUpdate = false) {
		this.connpool = connpool
		this.batchSize = batchSize
		this.buffer = []
		this.sql = 'INSERT INTO ' + tableName + ' (`' + columns.join('`, `') + '`) VALUES ?'
		if (onDuplicateUpdate) {
			this.sql += ' ON DUPLICATE KEY UPDATE ' + columns
				.map(column => `\`${column}\` = VALUES(\`${column}\`)`).join(', ')
		}
		this.headerBytes = Buffer.byteLength(this.sql) + 8
		this.bytes = this.headerBytes
	}

	async insert(data) {
		if (!this.limit) {
			const [[{limitBytes}]] = await this.connpool.query('SELECT @@max_allowed_packet AS limitBytes')
			this.limit = Number(limitBytes)
		}
		// Верхняя оценка с кавычками, разделителями и экранированием mysql2.
		let bytes = 4
		for (const value of data) {
			if (typeof value === 'string') bytes += 4 + 3 * value.length
			else if (Buffer.isBuffer(value)) bytes += 5 + 2 * value.length
			else bytes += 32
		}
		if (this.bytes + bytes > this.limit) {
			await this.flush()
			if (this.headerBytes + bytes > this.limit) {
				const sql = this.connpool.format(this.sql, [[data]])
				if (Buffer.byteLength(sql) + 5 > this.limit) {
					throw new RangeError('Одна запись превышает max_allowed_packet')
				}
			}
		}
		this.buffer.push(data)
		this.bytes += bytes
		if (this.buffer.length >= this.batchSize) await this.flush()
	}

	async flush() {
		if (!this.buffer.length) return
		await this.connpool.query(this.sql, [this.buffer])
		this.buffer = []
		this.bytes = this.headerBytes
	}
}

export default BulkInserter