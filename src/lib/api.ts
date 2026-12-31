import { olderThan, type StatusEvent, type StatusType } from './status.ts';
import { supabase } from './supabase.ts';
import { SUPABASE_URL } from '$app/env/public';

// Every call to the backend lives here. Functions throw when the backend refuses.
// `npm run build:demo` swaps this file for src/demo/api.ts.

function must<T>({ data, error }: { data: T; error: unknown }): T {
	if (error) throw error;
	return data;
}

export type Role = 'viewer' | 'sender';

/** Keep `callback` synchronous: awaiting Supabase calls inside it can deadlock. */
export function onSession(callback: (userId: string | null) => void): () => void {
	const { data } = supabase.auth.onAuthStateChange((_event, session) => {
		callback(session?.user.id ?? null);
	});
	return () => data.subscription.unsubscribe();
}

export async function signIn(email: string, password: string) {
	const { error } = await supabase.auth.signInWithPassword({ email, password });
	if (error) throw error;
}

export async function signOut() {
	await supabase.auth.signOut();
}

export async function getRole(userId: string): Promise<Role | null> {
	const row = must(
		await supabase.from('profiles').select('role').eq('user_id', userId).maybeSingle()
	);
	return row?.role ?? null;
}

/** Newest first. Access rules decide which rows each account receives. */
export async function listEvents(limit: number, after?: StatusEvent): Promise<StatusEvent[]> {
	const query = supabase
		.from('events')
		.select('id, source, type, note, occurred_at')
		.order('occurred_at', { ascending: false })
		.order('id', { ascending: false })
		.limit(limit);
	return must(await (after ? query.or(olderThan(after)) : query)) ?? [];
}

export function onNewEvent(callback: () => void): () => void {
	const channel = supabase
		.channel('events')
		.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'events' }, callback)
		.subscribe();
	return () => void supabase.removeChannel(channel);
}

/** The sources that are switched on. */
export async function listShared(): Promise<string[]> {
	const rows = must(await supabase.from('share_settings').select('source').eq('enabled', true));
	return (rows ?? []).map(({ source }) => source);
}

export async function setSharing(source: string, enabled: boolean) {
	must(
		await supabase
			.from('share_settings')
			.upsert({ source, enabled }, { onConflict: 'sender_id,source' })
	);
}

export async function pauseAll() {
	must(await supabase.from('share_settings').update({ enabled: false }).eq('enabled', true));
}

export async function sendStatus(type: StatusType, note: string) {
	must(await supabase.from('events').insert({ source: 'manual', type, note: note || null }));
}

export async function deleteEvent(id: number) {
	must(await supabase.from('events').delete().eq('id', id));
}

export async function stopSharing() {
	must(await supabase.rpc('stop_sharing'));
}

export interface Connections {
	token: { created_at: string; expires_at: string } | null;
	line: { linked_at: string } | null;
}

/** Where a Shortcut sends its updates. */
export const INGEST_URL = `${SUPABASE_URL}/functions/v1/ingest`;

export async function getConnections(): Promise<Connections> {
	const [token, line] = await Promise.all([
		supabase.from('ingest_tokens').select('created_at, expires_at').maybeSingle(),
		supabase.from('line_links').select('linked_at').not('linked_at', 'is', null).maybeSingle()
	]);
	return { token: must(token), line: must(line) };
}

/** The token can be read only this once. Any earlier token stops working. */
export async function createToken(): Promise<string> {
	return must(await supabase.rpc('create_ingest_token'));
}

export async function renewToken() {
	must(await supabase.rpc('renew_ingest_token'));
}

// Access rules limit both deletes to the sender's own row; the API still requires a filter.
export async function removeToken() {
	must(await supabase.from('ingest_tokens').delete().not('sender_id', 'is', null));
}

export async function unlinkLine() {
	must(await supabase.from('line_links').delete().not('sender_id', 'is', null));
}

/** Valid for 10 minutes. The sender types "link CODE" in the LINE group. */
export async function createLineCode(): Promise<string> {
	return must(await supabase.rpc('create_line_code'));
}

/** Also signs out every other device, so an old password stops being useful. */
export async function changePassword(password: string) {
	const { error } = await supabase.auth.updateUser({ password });
	if (error) throw error;
	const { error: signOutError } = await supabase.auth.signOut({ scope: 'others' });
	if (signOutError) throw signOutError;
}
