import date from "/-words/date.html.js"
import field from "/-dialog/field.html.js"
let revision
export const ROOT = (data, env) => {
	if (data?.msg) return data.msg
	const {work, dates} = data
	const recalc = !work.busy && revision !== undefined && revision !== work.revision
	if (!work.busy || revision === undefined) revision = work.revision
	const duration = work.started
		? (work.busy ? Date.now() : work.finished) - work.started
		: dates.date_recalc_finish ? (dates.date_recalc_finish - dates.date_recalc_start) * 1000 : 0
	return `
		<style>
			${env.scope} {
				transition: background-color 0.3s;
				padding:4px 8px;
				margin:-4px -8px;
			}
			${env.scope}.alert {
				background-color: #ffffd5;
			}
		</style>
		<div class="counter">${date.pass(duration)}</div>
		
		
		
		${work.failed || !dates.date_recalc_publicate ? showIndexTimer(data, env) : ''}

		<script type="module">
			const div = document.getElementById("${env.layer.div}")
			const counter = div.getElementsByClassName('counter')[0]
			
			if (${work.busy}) {
				div.classList.add('alert')
				setTimeout(async () => {
					if (!counter.closest('body')) return
					const Client = await window.getClient()
					Client.global('check')
				}, 1000)
			} else {
				div.classList.remove('alert')
			}

			if (${recalc}) setTimeout(async () => {
				if (!counter.closest('body')) return
				const Client = await window.getClient()
				Client.global('recalc')

		 		const represent = await import('/-sources/represent.js').then(r => r.default)
			 	represent.reload()
		 
			}, 1)
		</script>
	`
}


const showIndexTimer = (data, env) => `
	
	${data.work.failed ? '<div role="alert">Ошибка публикации. Подробности в журнале сервера.</div>' : ''}
	<div class="mute">
		Активность
		<br>${date.dmyhi(data.dates.date_recalc_start)}
		<br>${data.work.scheduled ? 'Публикация в ' + date.hi(data.work.scheduled / 1000) : 'Не опубликовано'}
		<!-- <div title="Рассчёт перезаписей, появлений, индекс позиций для поиска на сайте">Winner, Appear, ItemSearch</div> -->
	</div>
	<div>
		${field.button({
			cls: 'a',
			label:'Опубликовать',
			action:'/-sources/set-recalc-publicate',
			global:'check'
		})}
	</div>
	<script>
		if (${data.work.scheduled}) setTimeout(async () => {
			const Client = await window.getClient()
			Client.global('check')
		}, Math.max(1000, ${data.work.scheduled} - Date.now()))
	</script>
`
