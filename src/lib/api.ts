import { olderThan, type StatusEvent, type StatusType } from './status.ts';
import { supabase } from './supabase.ts';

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

export async function isSharing(): Promise<boolean> {
	const row = must(
		await supabase.from('share_settings').select('enabled').eq('source', 'manual').maybeSingle()
	);
	return row?.enabled ?? false;
}

export async function setSharing(enabled: boolean) {
	must(
		await supabase
			.from('share_settings')
			.upsert({ source: 'manual', enabled }, { onConflict: 'sender_id,source' })
	);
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
