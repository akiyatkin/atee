const Metrika = {}
export default Metrika
Metrika.hrefgoal = (href, goal) => {
	document.body.addEventListener('click', async e => {
		const a = e.target.closest('a[href^="'+href+'"]')
		if (!a) return
		Metrika.reachGoal(goal)
	})
	document.body.addEventListener('contextmenu', async e => {
		const a = e.target.closest('a[href^="'+href+'"]')
		if (!a) return
		Metrika.reachGoal(goal)
	})
	document.addEventListener('copy', ({ target }) => {
		const sel = getSelection()
		if (!sel.rangeCount || sel.isCollapsed) return
		const a = sel.getRangeAt(0).commonAncestorContainer
		.nodeType === 3 
		  ? sel.getRangeAt(0).commonAncestorContainer.parentElement?.closest('a[href^="'+href+'"]')
		  : sel.getRangeAt(0).commonAncestorContainer.closest?.('a[href^="'+href+'"]')

		if (!a) return 
		Metrika.reachGoal(goal)
	})
}
Metrika.reachGoal = (goal, div) => {
	if (div && !div.closest('body')) return
	console.log('Goal.reach ' + goal)
	const metrikaid = window.Ya ? window.Ya._metrika.getCounters()[0].id : false
	if (metrikaid) ym(metrikaid, 'reachGoal', goal)
}