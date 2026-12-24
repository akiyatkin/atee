import module from 'node:module'

if (module.registerHooks) {
	const { resolve } = await import('./loader.js')
	module.registerHooks({ resolve })
} else {
	// Совместимость с версиями Node.js до появления registerHooks.
	module.register('./loader.js', import.meta.url)
}
