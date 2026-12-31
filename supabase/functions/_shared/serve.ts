import { createRpc, type Rpc } from './rpc.ts';

/** Starts a function with database access. Supabase provides the URL and the key. */
export function serve(handle: (request: Request, rpc: Rpc) => Promise<Response>) {
	const rpc = createRpc(required('SUPABASE_URL'), secretKey());
	Deno.serve(async (request) => {
		try {
			return await handle(request, rpc);
		} catch (error) {
			// Messages here never contain tokens or message text.
			console.error(error instanceof Error ? error.message : 'unknown error');
			return new Response(null, { status: 500 });
		}
	});
}

export function required(name: string): string {
	const value = Deno.env.get(name);
	if (!value) throw new Error(`${name} is not set`);
	return value;
}

/** Older projects only have the legacy service_role key. */
function secretKey(): string {
	const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
	return keys.default ?? required('SUPABASE_SERVICE_ROLE_KEY');
}
