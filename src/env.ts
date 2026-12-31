import { defineEnvVars } from '@sveltejs/kit/env';
import { assertPublicKey } from './lib/keys.ts';

export const variables = defineEnvVars({
	SUPABASE_URL: {
		public: true,
		static: true,
		schema: (value) => {
			if (!value) throw new Error('SUPABASE_URL is not set (see .env.example)');
			return value;
		}
	},
	SUPABASE_PUBLISHABLE_KEY: {
		public: true,
		static: true,
		schema: assertPublicKey
	}
});
