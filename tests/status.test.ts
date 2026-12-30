import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertPublicKey } from '../src/lib/keys.ts';
import { olderThan, statusLabel, timeAgo } from '../src/lib/status.ts';

const now = Date.parse('2026-12-30T12:00:00Z');

test('timeAgo picks a readable unit', () => {
	assert.equal(timeAgo('2026-12-30T11:59:40Z', now), 'just now');
	assert.equal(timeAgo('2026-12-30T11:55:00Z', now), '5 minutes ago');
	assert.equal(timeAgo('2026-12-30T09:00:00Z', now), '3 hours ago');
	assert.equal(timeAgo('2026-12-28T12:00:00Z', now), '2 days ago');
});

test('timeAgo tolerates a device clock that is behind', () => {
	assert.equal(timeAgo('2026-12-30T12:00:30Z', now), 'just now');
});

test('statusLabel falls back to the raw type', () => {
	assert.equal(statusLabel('busy'), 'Busy');
	assert.equal(statusLabel('new_source_type'), 'new_source_type');
});

test('olderThan breaks ties on id', () => {
	assert.equal(
		olderThan({ id: 7, occurred_at: '2026-12-30T12:00:00+00:00' }),
		'occurred_at.lt."2026-12-30T12:00:00+00:00",and(occurred_at.eq."2026-12-30T12:00:00+00:00",id.lt.7)'
	);
});

test('secret keys are refused at build time', () => {
	const jwt = (role: string) => `x.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.y`;
	assert.throws(() => assertPublicKey(undefined));
	assert.throws(() => assertPublicKey('sb_secret_abc'));
	assert.throws(() => assertPublicKey(jwt('service_role')));
	assert.equal(assertPublicKey(jwt('anon')), jwt('anon'));
	assert.equal(assertPublicKey('sb_publishable_abc'), 'sb_publishable_abc');
});
