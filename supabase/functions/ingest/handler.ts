import { readBody, type Rpc } from '../_shared/rpc.ts';

const HTTP_STATUS: Record<string, number> = {
	stored: 200,
	// Not an error: the Shortcut must stay quiet while its owner has paused.
	not_sharing: 200,
	bad_token: 401,
	bad_type: 400,
	rate_limited: 429
};

/** Receives one update from an iOS Shortcut. The database decides whether to store it. */
export async function handleIngest(request: Request, rpc: Rpc): Promise<Response> {
	if (request.method !== 'POST') return reply('use POST', 405);

	const token = request.headers.get('x-ingest-token');
	if (!token) return reply('bad_token', 401);

	const body = await readBody(request, 2048);
	if (body === null) return reply('too large', 413);

	let input: unknown;
	try {
		input = JSON.parse(body);
	} catch {
		return reply('body must be JSON', 400);
	}
	const { source, type, note } = (input ?? {}) as Record<string, unknown>;
	if (typeof source !== 'string' || typeof type !== 'string') {
		return reply('source and type are required', 400);
	}

	const result = String(
		await rpc('ingest_event', {
			p_token: token,
			p_source: source,
			p_type: type,
			p_note: typeof note === 'string' ? note : null
		})
	);
	return reply(result, HTTP_STATUS[result] ?? 500);
}

function reply(status: string, code: number): Response {
	return Response.json({ status }, { status: code });
}
