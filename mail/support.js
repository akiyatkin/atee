export function createToSupport(conf, send, timeout = 10000) {
	return async (subject, html, email) => {
		const fail = reason => {
			console.error('Mail.toSupport:', reason)
			return false
		}
		const to = typeof conf.support === 'string' ? conf.support.trim() : conf.support
		if (!to || (Array.isArray(to) && !to.length)) return fail('Не указан support в data/.mail.json')
		if (!send) return fail('Не настроен транспорт nodemailer')
		let timer
		try {
			const info = await Promise.race([
				send({from: conf.from, to, replyTo: email || null, subject, html}),
				new Promise(resolve => { timer = setTimeout(() => resolve(null), timeout) })
			])
			if (!info) return fail('Нет подтверждения SMTP')
			if (!info.accepted?.length || info.rejected?.length) return fail('SMTP не принял всех получателей')
			return info
		} catch {
			return fail('Ошибка отправки SMTP')
		} finally {
			clearTimeout(timer)
		}
	}
}
