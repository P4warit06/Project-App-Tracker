/** The key is shipped to the browser, so refuse to build with one that bypasses access rules. */
export function assertPublicKey(value: string | undefined): string {
	if (!value) throw new Error('SUPABASE_PUBLISHABLE_KEY is not set (see .env.example)');
	if (value.startsWith('sb_secret_') || jwtRole(value) === 'service_role') {
		throw new Error('SUPABASE_PUBLISHABLE_KEY holds a secret key. Use the publishable key.');
	}
	return value;
}

function jwtRole(token: string): unknown {
	const payload = token.split('.')[1];
	if (!payload) return undefined;
	try {
		return JSON.parse(atob(payload.replaceAll('-', '+').replaceAll('_', '/'))).role;
	} catch {
		return undefined;
	}
}
