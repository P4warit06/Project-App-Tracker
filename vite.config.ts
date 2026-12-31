import { fileURLToPath } from 'node:url';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
	// The Content Security Policy only lets the page talk to your own Supabase project.
	const url = loadEnv(mode, process.cwd(), '').SUPABASE_URL;
	const supabase = url ? new URL(url) : undefined;
	const connect = supabase
		? [supabase.origin, `${supabase.protocol === 'https:' ? 'wss' : 'ws'}://${supabase.host}`]
		: [];

	// The demo is the same screens on invented data, built as one self-contained page.
	const demo = mode === 'demo';
	const src = (path: string) => fileURLToPath(new URL(`./src/${path}`, import.meta.url));

	return {
		resolve: {
			alias: demo
				? [
						{ find: '#lib/api.ts', replacement: src('demo/api.ts') },
						{ find: '#lib/components/App.svelte', replacement: src('demo/Demo.svelte') }
					]
				: []
		},
		plugins: [
			sveltekit({
				compilerOptions: {
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},
				// A single-page app: static files only, no server of our own to patch.
				adapter: adapter({ pages: demo ? 'build-demo' : 'build', fallback: 'index.html' }),
				router: { type: 'hash' },
				output: { bundleStrategy: demo ? 'inline' : 'split' },
				csp: demo ? undefined : {
					mode: 'hash',
					directives: {
						'default-src': ['self'],
						'script-src': ['self'],
						'style-src': ['self'],
						// Allows exactly one inline style: SvelteKit's screen-reader announcer.
						'style-src-attr': ['unsafe-hashes', 'sha256-S8qMpvofolR8Mpjy4kQvEm7m1q8clzU4dfDH0AmvZjo='],
						'connect-src': ['self', ...(connect as `${string}://${string}.${string}`[])],
						'object-src': ['none'],
						'base-uri': ['self'],
						'form-action': ['self']
					}
				}
			})
		]
	};
});
