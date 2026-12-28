const initialVersion = Date.now()
let ACCESS_TIME = 0, UPDATE_TIME = 0

this.addEventListener('install', event => {
	console.log('SW install')
  	this.skipWaiting();
})

this.addEventListener('activate', event => {
	console.log('SW activate')
})


this.addEventListener('message', event => {
	const { access_time, update_time } = event.data || {}
	if (!Number.isSafeInteger(access_time) || access_time <= 0 ||
		!Number.isSafeInteger(update_time) || update_time <= 0) return
	// До первого сообщения используем локальную версию. Затем сравниваем
	// только серверные отметки, независимо от порядка ответов вкладкам.
	ACCESS_TIME = Math.max(ACCESS_TIME, access_time)
	UPDATE_TIME = Math.max(UPDATE_TIME, update_time)
	event.ports?.[0]?.postMessage(true)
})

this.addEventListener('fetch', event => {
	//Только с сервера, только GET, и без -

	if (event.request.method !== 'GET') return

	let url = new URL(event.request.url)
	
	//??
	if (url.origin !== location.origin) return

	let dyn = false
	let ext = url.pathname.match(/\.(\w+$)/) //Любая точка делает запрос нединамическим с update_cache
	if (~url.search.indexOf('sw=public')) {
		dyn = false
	} else if (!ext) {
		dyn = true
	}

	//?sw=public - делает из динамики кэш как у статики. Кэш мощнее. но обновится с update_time
	//?t - отключает обработку, если кэш есть он не сбросится никогда. Самый мощный кэш. не реагирует ни на update_time ни на access_time из расчёта что там nostore заголовок есть
	if (/[&\?]t[=&\?]/.test(url.search)) return
	if (/[&\?]t$/.test(url.search)) return


	const {
		mode,
		credentials, headers, integrity,
		method, redirect, referrer, referrerPolicy
	} = event.request

	let cache = 'default'

	url = event.request.url
	url = url + (~url.indexOf('?') ? '&' : '?') + 't='
	if (dyn || event.request.mode == 'navigate') {
		url += ACCESS_TIME || initialVersion
	} else {
		url += UPDATE_TIME || initialVersion
	}

	let options = {
		mode: mode === 'navigate' ? 'no-cors' : mode,
		cache, credentials, headers, integrity,
		method, redirect, referrer, referrerPolicy
	}
	let request = new Request(url, options)


	let response = fetch(request).catch(e => null)
	// let response = fetch(request).then(response => {
	// 	response.headers.set('Cache-Control', 'no-store')
	// })
	
	event.respondWith(response)
});
