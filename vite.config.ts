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

	return {
		plugins: [
			sveltekit({
				compilerOptions: {
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},
				// A single-page app: static files only, no server of our own to patch.
				adapter: adapter({ fallback: 'index.html' }),
				csp: {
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
