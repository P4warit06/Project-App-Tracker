import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { handleIngest } from '../supabase/functions/ingest/handler.ts';
import { handleLine } from '../supabase/functions/line-webhook/handler.ts';

type Call = [string, Record<string, unknown>];

function fakeRpc(result: unknown = null) {
	const calls: Call[] = [];
	const rpc = async (name: string, args: Record<string, unknown>) => {
		calls.push([name, args]);
		return result;
	};
	return { calls, rpc };
}

const post = (body: string, headers: Record<string, string> = {}) =>
	new Request('http://local.test', { method: 'POST', body, headers });

const token = { 'x-ingest-token': 't' };
const playing = JSON.stringify({ source: 'roblox', type: 'playing', note: 'Tower' });

test('ingest passes the update to the database', async () => {
	const { calls, rpc } = fakeRpc('stored');
	const response = await handleIngest(post(playing, token), rpc);
	assert.equal(response.status, 200);
	assert.deepEqual(calls, [
		['ingest_event', { p_token: 't', p_source: 'roblox', p_type: 'playing', p_note: 'Tower' }]
	]);
});

test('ingest maps database answers to HTTP codes', async () => {
	for (const [result, status] of [
		['not_sharing', 200],
		['bad_token', 401],
		['bad_type', 400],
		['rate_limited', 429]
	] as const) {
		const response = await handleIngest(post(playing, token), fakeRpc(result).rpc);
		assert.equal(response.status, status, result);
	}
});

test('ingest refuses bad requests without touching the database', async () => {
	const { calls, rpc } = fakeRpc();
	assert.equal((await handleIngest(new Request('http://local.test'), rpc)).status, 405);
	assert.equal((await handleIngest(post(playing), rpc)).status, 401);
	assert.equal((await handleIngest(post('nope', token), rpc)).status, 400);
	assert.equal((await handleIngest(post('null', token), rpc)).status, 400);
	assert.equal((await handleIngest(post('{"source":1}', token), rpc)).status, 400);
	assert.equal((await handleIngest(post('x'.repeat(3000), token), rpc)).status, 413);
	assert.equal(calls.length, 0);
});

const secret = 'line-secret';
const signed = (events: unknown[]) => {
	const body = JSON.stringify({ events });
	const signature = createHmac('sha256', secret).update(body).digest('base64');
	return post(body, { 'x-line-signature': signature });
};
const message = (text: string | undefined, source: object, type = 'text') => ({
	type: 'message',
	timestamp: Date.parse('2026-12-31T10:00:00Z'),
	source,
	message: { id: 'm1', type, text }
});
const group = { type: 'group', userId: 'U1', groupId: 'C1' };

test('LINE requests need a valid signature', async () => {
	const { calls, rpc } = fakeRpc();
	const body = JSON.stringify({ events: [message('hi', group)] });
	for (const headers of [{}, { 'x-line-signature': 'AAAA' }, { 'x-line-signature': '%%%' }]) {
		assert.equal((await handleLine(post(body, headers), rpc, secret)).status, 401);
	}
	assert.equal(calls.length, 0);
});

test('LINE group messages are forwarded with their send time', async () => {
	const { calls, rpc } = fakeRpc();
	const events = [message('hello', group), message(undefined, group, 'sticker')];
	assert.equal((await handleLine(signed(events), rpc, secret)).status, 200);
	assert.deepEqual(calls[0], [
		'ingest_line_message',
		{
			p_line_user_id: 'U1',
			p_group_id: 'C1',
			p_message_id: 'm1',
			p_note: 'hello',
			p_sent_at: '2026-12-31T10:00:00.000Z'
		}
	]);
	assert.equal(calls[1][1].p_note, '(sticker)');
});

test('a link code is used for linking and never stored', async () => {
	const { calls, rpc } = fakeRpc(true);
	await handleLine(signed([message('Link 0123456789ab', group)]), rpc, secret);
	assert.deepEqual(calls, [
		['link_line', { p_code: '0123456789ab', p_line_user_id: 'U1', p_group_id: 'C1' }]
	]);
});

test('unsend is passed on; private chats with the bot are ignored', async () => {
	const { calls, rpc } = fakeRpc();
	await handleLine(
		signed([
			{ type: 'unsend', timestamp: 0, source: group, unsend: { messageId: 'm1' } },
			message('secret', { type: 'user', userId: 'U1' }),
			{ type: 'join', timestamp: 0, source: group }
		]),
		rpc,
		secret
	);
	assert.deepEqual(calls, [['unsend_line_message', { p_message_id: 'm1' }]]);
});
