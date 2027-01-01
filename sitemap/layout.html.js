const sitemap = {}
export default sitemap
const csslink = src => `<link rel="stylesheet" href="${src}">`
const forattr = value => value ? value.replaceAll('"','&quot;') : ''
const addhost = (host, src) => {
	if (!src && src != "") return ''
	const reg = /^https?:\/\//i;
	if (reg.test(src)) return src
	else return 'https://' + host + src
}
sitemap.HEAD = (head, env) => `
	<title>${forattr(head?.title)}</title>
	<meta name="description" content="${forattr(head?.description)}">
	<meta name="keywords" content="${forattr(head?.keywords)}">
	<meta name="robots" content="${head?.robots ? forattr(head?.robots) : (head?.hidden ? 'noindex,nofollow' : 'all')}" />
	<meta name="last-modified" content="${new Date().toISOString()}" />
	<meta property="og:image" content="${addhost(env.host, head?.image_src)}">
	<link rel="image_src" href="${addhost(env.host, head?.image_src)}">
	<link rel="canonical" href="${addhost(env.host, head?.canonical)}">
	
	<link rel="sitemap" type="application/xml" title="Sitemap" href="/sitemap.xml">
	${head?.css?.map(csslink).join('') || ''}
	<script type="module">//Независимая обработка metatags и sitemap
		//При переходах нужно это всё обновлять
		const qs = q => document.head.querySelector(q) || {}
		const temp = document.createElement('div')
		const addhost = (host, src) => {
			if (!src && src != "") return ''
			const reg = /^https?:\/\//i;
			if (reg.test(src)) return src
			else return 'https://' + host + src
		}
		const rules = {
			title: title => {
				temp.innerHTML = title
				document.title = temp.innerText
			},
			description: descr => {
				qs('meta[name=description]').content = descr
			},
			robots: keys => {
				qs('meta[name=robots]').content = keys
			},
			keywords: keys => {
				qs('meta[name=keywords]').content = keys
			},
			css: srcs => {
				for (const href of srcs) {
					if (document.head.querySelector('link[href="'+href+'"]')) continue
					const link = document.createElement('link')
					link.rel = 'stylesheet'
					link.href = href
					document.head.prepend(link)
				}
			},
			image_src: src => {
				qs('meta[property="og:image"]').content = addhost('${env.host}', src)
				qs('link[rel=image_src]').href = addhost('${env.host}', src)
			},
			canonical: src => {
				qs('link[rel="canonical"]').href = addhost('${env.host}', src)
			}
		}
		let lasthead
		window.addEventListener('crossing', async ({detail: env}) => {
			const { timings, bread, theme } = env			
			const nexthead = '/-sitemap/get-head?search=' + encodeURI(bread.search) + '&path=' + bread.path + '&root='+bread.root + '&m='+(bread.get.m ?? '')
			if (nexthead == lasthead) return
			lasthead = nexthead
			const data = await fetch(nexthead).then(res => res.json())
			if (!data.canonical) data.canonical = location.href
			for (const rule in data) rules[rule]?.(data[rule])
			if (!data.robots) rules.robots(data.hidden ? 'noindex,nofollow' : 'all')
			const event = new CustomEvent('crossing-sitemap-headready', {detail: env})
			window.dispatchEvent(event)
		})
	</script>
`

sitemap.ROBOTS_TXT = (data, env) => `Host: ${env.host}
Sitemap: https://${env.host}/sitemap.xml
Clean-param: t
Clean-param: count
Clean-param: m
Clean-param: theme
Clean-param: region
Clean-param: utm_source&utm_medium&utm_campaign&utm_content&utm_term
Clean-param: ybaip
Clean-param: etext`


sitemap.SITEMAP_XML = (data, env) => `<?xml version="1.0" encoding="UTF-8"?>
	<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
		${Object.values(data.headings).map(heading => showHeading(data, env, heading)).join('')}		
	</urlset>
`
const showHeading = (data, env, heading) => `
	${Object.entries(heading.items).map(([href, head]) => showUrl(data, env, href, head)).join('')}
`
const showUrl = (data, env, href, head) => `<url>
	<loc>https://${env.host}${href ? '/' : ''}${href}</loc>
	<lastmod>${data.modified}</lastmod>
	<changefreq>monthly</changefreq>
	<priority>0.5</priority>
</url>`