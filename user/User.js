import Mail from "@atee/mail"
import config from '@atee/config'
import crypto from 'crypto'
import nicked from "@atee/nicked"

const User = {
	harvest: async (view) => {
		const token = (t => t ? t[2] : false)(view.visitor.client.cookie.match('(^|;)?-token=([^;]*)(;|$)'))
		if (!token) return false
		const user = await User.getUserByToken(view, token)
		if (!user) return false
		return user
	},
	mergeguest: async (db, olduser, newuser) => { //Вызывается из обработок и содержит проверку гость или не гость
		if (!olduser) return
		if (olduser.date_signup) return
		if (newuser.user_id == olduser.user_id) return
		await User.mergeuser(db, olduser, newuser)
	},
	mergeuser: async (db, olduser, newuser) => { 
		//Другие мёрджи дополняют этот обработчик через подмену
		//Зарегистрированного пользователя тоже можно замёрджить. Старый будет удалён, даже если был зарегистрирован
		//Прошлый пользователь ещё не регистрировался, надо замёрджить и удалить его
		await User.delete(db, olduser.user_id)
	},
	delete: async (db, user_id) => {
		await db.exec('DELETE from user_users where user_id = :user_id', {user_id})
		await db.exec('DELETE from user_uemails where user_id = :user_id', {user_id})
		//Можно вернуть строку с сообщением
	},
	link: '/user/result',
	createToken: () => {
		const token = crypto.randomBytes(12).toString('hex')
		return token
	},
	create: async db => {
		db = db.gets ? await db.get('db') : db
		const token = User.createToken()
		const password = token.substr(0, 6)
		const timezone = Intl.DateTimeFormat ? Intl.DateTimeFormat().resolvedOptions().timeZone : ''
		const new_id = await db.insertId(`
			INSERT INTO user_users (timezone, password, token, date_token, date_create, date_active) 
			VALUES(:timezone, :password, :token, now(), now(), now())
		`, {timezone, password, token})
		if (!new_id) return false
		const newuser = await User.getUserById(db, new_id)
		return newuser
	},
	createAndSet: async (db, view) => {
		const user = await User.create(db)
		User.setCookie(view, user)
		return user.user_id
	},
	sendSub: async (sub, email, data) => { //на конкретный адрес пользователя
		const tpl = await import('/-user/mail.html.js').then(res => res.default)
		if (!tpl[sub]) return false
		if (!tpl[sub + '_subject']) false
		const subject = tpl[sub + '_subject'](data)
		const html = tpl[sub](data)
		const r = await Mail.toUser(subject, html, email)
		return !!r?.accepted?.length
	},
	
	setCookie: (view, user) => {
		return view.setCookie('-token', user.user_id + '-' + user.token)
	},
	delCookie: view => {
		return view.delCookie('-token')
	},
	getTok: token => {
		if (!token) return false
		const r = token.split('-')
		if (r.length != 2) return false
		const user_id = Number(r[0])
		if (!user_id) return false;
		return {user_id, token: r[1]}
	},
	getUserIdByEmail: async (db, email) => {
		return await db.col(`
			SELECT e.user_id
			FROM user_uemails e 
			WHERE e.email = :email
		`, { email })
	},
	getUserByEmail: async (db, email) => {
		const user_id = await User.getUserIdByEmail(db, email)
		if (!user_id) return false
		return User.getUserById(db, user_id)
	},
	getUserByToken: async (db, token) => {
		const tok = User.getTok(token)
		if (!tok) return false
		const user = await User.getUserById(db, tok.user_id)
		if (!user) return false
		if (tok.token == user.token) return user
		return false
	},
	getUserById: async (db, user_id) => {
		db = db.gets ? await db.get('db') : db
		const user = await db.fetch(`
			SELECT 
				u.user_id, 
				e.email,
				u.token,
				UNIX_TIMESTAMP(u.date_token) as date_token,
				UNIX_TIMESTAMP(e.date_verified) as date_verified,
				UNIX_TIMESTAMP(u.date_active) as date_active,
				UNIX_TIMESTAMP(u.date_signup) as date_signup 
			FROM user_users u
			LEFT JOIN user_uemails e on (e.user_id = u.user_id and e.ordain = 1)
			WHERE u.user_id = :user_id
		`, {user_id})
		if (!user) return false

		if (user.email) {
			const conf = await config('user')
			user.manager = !!~conf.managers.indexOf(user.email)
		}
		return user
	},
	
	
	
	sendin: async (db, user_id, host) => {
		const emails = await db.colAll('select email from user_uemails where user_id = :user_id', {user_id})
		if (!emails.length) return false
		const email = emails.join(',')
		const user = await User.getUserById(db, user_id)
		return User.sendSub('sendin', email, { user, host })
	},
	sendup: async (db, user_id, host, email) => { //Регистрация нового email адреса
		await User.addEmail(db, user_id, email)
		const date_signup = await db.col(`SELECT date_signup FROM user_users WHERE user_id = :user_id`, {user_id})
		if (!date_signup) {
			await db.affectedRows(`
				UPDATE
					user_users
				SET
					date_signup = now()
				WHERE
					user_id = :user_id
			`, {user_id})
		}
		const conf = await config('user')
		if (conf.autosentconfirm) return await User.sendVerify(db, user_id, email, host)
		return true
	},
	sendVerify: async (db, user_id, email, host, go) => {
		const code_verify = crypto.randomBytes(4).toString('hex').toUpperCase()
		const user = await User.getUserById(db, user_id)
		const sent = await User.sendSub('sendup', email, { email, code_verify, user, host, go })
		if (!sent) return false

		// До подтверждения SMTP сохраняем прежний код и срок его действия.
		const updated = await db.affectedRows(`
			UPDATE
				user_uemails
			SET
				code_verify = :code_verify,
				date_verify = now()
			WHERE
				user_id = :user_id 
				and email = :email
		`, { email, user_id, code_verify })
		return updated > 0
	},
	signup: async (view, user_id, email) => { //depricated
		const host = view.visitor.client.host
		const db = await view.get('db')
		return User.sendup(db, user_id, view.visitor.client.host, email)
	},
	addEmail: async (db, user_id, email) => {
		await db.affectedRows(`
			UPDATE
				user_uemails
			SET
				ordain = ordain + 2
			WHERE
				user_id = :user_id
		`, { user_id })
		const search = nicked(email)
		await db.affectedRows(`
			INSERT INTO 
				user_uemails
			SET
				user_id = :user_id,
				email = :email,
				search = :search,
				date_add = now(),
				ordain = 1
		`, {search, email, user_id})		
	},
	delAllEmail: async (db, user_id) => {
		return await db.affectedRows(`
			DELETE FROM 
				user_uemails
			WHERE
				user_id = :user_id
		`, {user_id})
	},
	delEmail: async (db, user_id, email) => {
		return await db.affectedRows(`
			DELETE FROM 
				user_uemails
			WHERE
				user_id = :user_id
				and email = :email
		`, {email, user_id})
	},
	reorderEmails: async (db, user_id) => {
		const list = await db.all(`
			SELECT email, ordain
			FROM user_uemails
			WHERE user_id = :user_id
			ORDER BY ordain
		`, {user_id})

		let ordain = 1
		const promises = []
		for (const {email} of list) {
			const r = db.exec(`
				UPDATE user_uemails
				SET ordain = :ordain
				WHERE email = :email and user_id = :user_id
			`, {ordain, user_id, email})
			promises.push(r)
			ordain = ordain + 2
		}
		return Promise.all(promises)
	}

}
export default User