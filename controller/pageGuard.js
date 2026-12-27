// Проверка cookie для параметрических HTML-страниц (guardParams).
// Маркер не является секретом: он отделяет клиентов без cookie/JS от SSR.
export const GUARD_COOKIE = 'atee-guard'
export const GUARD_VALUE = '1'
export const GUARD_STATUS = 428
export const GUARD_MAX_AGE = 30 * 24 * 60 * 60

const escapeHtml = str => String(str).replace(/[&<>"']/g, char => ({
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;'
})[char])

export function hasGuardParams(get, names) {
	if (!Array.isArray(names) || !names.length) return false
	if (!get) return false
	for (const name of names) {
		if (typeof name === 'string' && name && Object.hasOwn(get, name)) return true
	}
	return false
}

export function hasGuardCookie(header) {
	if (!header) return false
	for (const part of String(header).split(';')) {
		const i = part.indexOf('=')
		if (i < 0) continue
		if (part.slice(0, i).trim() !== GUARD_COOKIE) continue
		if (part.slice(i + 1).trim() === GUARD_VALUE) return true
	}
	return false
}

export function guardSetCookie() {
	return `${GUARD_COOKIE}=${GUARD_VALUE}; Path=/; SameSite=Lax; Max-Age=${GUARD_MAX_AGE}`
}

export function challengeHTML(clean = '/') {
	const cookie = GUARD_COOKIE + '=' + GUARD_VALUE
	return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex,nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Проверка доступа</title>
<script>
(function () {
	var cookie = ${JSON.stringify(cookie)};
	var has = document.cookie.split(';').some(function (part) {
		return part.trim() === cookie;
	});
	if (!has) return;
	try {
		var key = 'atee-guard-reload';
		var last = Number(sessionStorage.getItem(key)) || 0;
		if (Date.now() - last < 5000) return;
		sessionStorage.setItem(key, String(Date.now()));
	} catch (e) {}
	location.reload();
})();
</script>
</head>
<body>
<h1>Проверка доступа</h1>
<p>Чтобы открыть страницу с выбранными параметрами, разрешите cookie для этого сайта.</p>
<p><a href="">Продолжить с параметрами</a></p>
<p><a href="${escapeHtml(clean)}">Открыть без параметров</a></p>
</body>
</html>`
}
