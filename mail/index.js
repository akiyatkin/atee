import { createToSupport } from './support.js'
import nodemailer from 'nodemailer'
import fs from 'node:fs/promises'
import config from '@atee/config'

const conf = await config('mail')
const transport = conf.nodemailer ? nodemailer.createTransport(conf.nodemailer) : false
//if (!transport) console.log('nodemailer не настроен в .mail.json')
if (transport) await fs.mkdir('data/auto/mail/', { recursive: true }).catch(e => null)

const Mail = {
	emailreg: /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/,
	isEmail: (email) => {
		return email && email.toLowerCase().match(Mail.emailreg)
	},
	saveSend: message => {
		if (!transport) return false
		const info = transport.sendMail(message).catch(() => console.error('Mail.saveSend: ошибка отправки SMTP'))
		return info
	},
	toSupport: createToSupport(conf, transport && (message => transport.sendMail(message))),
	toUser: (subject, html, email, replayto) => {
		if (!replayto) {
			const r = conf.to.split(',')
			replayto = r[0].trim()
		}
		const opt = {
			from: conf.from, 
			to: email,
			replyTo: replayto,
			subject,
			html
		}
		const info = Mail.saveSend(opt)
		return info
	},
	toUserFrom: (subject, html, email, replayto) => {
		if (!replayto) {
			const r = conf.to.split(',')
			replayto = r[0].trim()
		}
		const opt = {
			from: replayto || conf.from, 
			to: email,
			replyTo: replayto,
			subject,
			html
		}
		const info = Mail.saveSend(opt)
		return info
	},
	toAdmin: (subject, html, email) => {
		const opt = {
			from: conf.from, 
			to: conf.to,
			replyTo: null,
			subject,
			html
		}
		if (email) opt.replyTo = email

		const info = Mail.saveSend(opt)
		return info
	},
	toAdminSplit: async (subject, html, email) => {
		const tos = (conf.to || '').split(',').map(to => to.trim()).filter(Boolean)
		const results = await Promise.allSettled(tos.map(async to => Mail.toUser(subject, html, to, email)))
		const accepted = results.filter(r => r.status === 'fulfilled' && r.value?.accepted?.length)
		if (accepted.length) {
			if (accepted.length < tos.length) {
				console.warn('Mail.toAdminSplit: SMTP принял письма для части получателей', accepted.length, 'из', tos.length)
			}
			return accepted[0].value
		}

		const reason = tos.length
			? 'Нет подтверждения SMTP ни для одного администратора. Число адресатов: ' + tos.length + '.'
			: 'Не указаны адреса администраторов.'
		console.error('Mail.toAdminSplit:', reason)
		await Mail.toSupport('Не удалось отправить письма администраторам', '<p>' + reason + '</p><p>Проверьте настройки почты и журнал отправки.</p>')
		return false
	},
	toAdminFrom: (subject, html, email) => {
		const opt = {
			from: email, 
			to: conf.to,
			replyTo: email,
			subject,
			html
		}

		const info = Mail.saveSend(opt)
		return info
	},
	send: (subject, html, email) => { //depricated
		return Mail.toAdmin(subject, html, email)
	}
}
export default Mail
