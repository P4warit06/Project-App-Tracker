import { readBody, type Rpc } from '../_shared/rpc.ts';

interface LineEvent {
	type: string;
	timestamp: number;
	source?: { type: string; userId?: string; groupId?: string };
	message?: { id: string; type: string; text?: string };
	unsend?: { messageId: string };
}

/** Receives group messages from LINE. Nobody but the linked sender is ever stored. */
export async function handleLine(request: Request, rpc: Rpc, secret: string): Promise<Response> {
	if (request.method !== 'POST') return new Response(null, { status: 405 });

	const body = await readBody(request, 256 * 1024);
	if (body === null) return new Response(null, { status: 413 });
	if (!(await signatureIsValid(body, request.headers.get('x-line-signature'), secret))) {
		return new Response(null, { status: 401 });
	}

	const { events } = JSON.parse(body) as { events: LineEvent[] };
	for (const event of events) await handleEvent(event, rpc);
	return new Response(null, { status: 200 });
}

async function handleEvent(event: LineEvent, rpc: Rpc) {
	if (event.type === 'unsend' && event.unsend) {
		await rpc('unsend_line_message', { p_message_id: event.unsend.messageId });
		return;
	}

	const { userId, groupId } = event.source ?? {};
	if (event.type !== 'message' || !event.message || !userId || !groupId) return;

	const code = /^\s*link\s+([0-9a-f]{12})\s*$/i.exec(event.message.text ?? '')?.[1];
	if (code) {
		await rpc('link_line', { p_code: code, p_line_user_id: userId, p_group_id: groupId });
		return;
	}

	await rpc('ingest_line_message', {
		p_line_user_id: userId,
		p_group_id: groupId,
		p_message_id: event.message.id,
		p_note: event.message.text ?? `(${event.message.type})`,
		p_sent_at: new Date(event.timestamp).toISOString()
	});
}

/** crypto.subtle.verify compares in constant time. */
async function signatureIsValid(body: string, signature: string | null, secret: string) {
	if (!signature) return false;
	let bytes: Uint8Array<ArrayBuffer>;
	try {
		bytes = Uint8Array.from(atob(signature), (char) => char.charCodeAt(0));
	} catch {
		return false;
	}
	const encoder = new TextEncoder();
	const algorithm = { name: 'HMAC', hash: 'SHA-256' };
	const key = await crypto.subtle.importKey('raw', encoder.encode(secret), algorithm, false, [
		'verify'
	]);
	return crypto.subtle.verify('HMAC', key, bytes, encoder.encode(body));
}
