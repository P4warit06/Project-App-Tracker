import type { StatusEvent, StatusType } from '../lib/status.ts';

// An in-memory stand-in for src/lib/api.ts. Everything in here is invented.

let nextId = 1;
let shared = ['manual', 'line', 'place', 'tiktok', 'roblox'];
let events: StatusEvent[] = [];
const listeners = new Set<() => void>();

function add(source: string, type: string, note: string | null, minutesAgo = 0) {
	const occurred_at = new Date(Date.now() - minutesAgo * 60_000).toISOString();
	events.unshift({ id: nextId++, source, type, note, occurred_at });
	notify();
}

const notify = () => listeners.forEach((listener) => listener());

add('place', 'arrived', 'School', 312);
add('manual', 'busy', 'in class until 3', 305);
add('line', 'message', 'phone away now, talk later', 304);
add('place', 'left', 'School', 96);
add('tiktok', 'opened', null, 58);
add('tiktok', 'closed', null, 41);

const story: [string, string, string | null][] = [
	['roblox', 'playing', 'Tower of Hell'],
	['line', 'message', 'one more round then I call you'],
	['roblox', 'stopped', null],
	['manual', 'free', 'call me!'],
	['tiktok', 'opened', null],
	['place', 'arrived', 'Home'],
	['manual', 'sleeping', 'good night']
];
let step = 0;

/** Claude, as the partner, does the next thing. Sources that are off send nothing. */
export function partnerActs() {
	for (let tries = 0; tries < story.length; tries++) {
		const [source, type, note] = story[step++ % story.length];
		if (shared.includes(source)) return add(source, type, note);
	}
}

/** Whose screen is open. The real app knows this from the signed-in account. */
let viewing = true;
export function openAs(role: 'viewer' | 'sender') {
	viewing = role === 'viewer';
}

export async function listEvents(limit: number, after?: StatusEvent): Promise<StatusEvent[]> {
	const visible = viewing ? events.filter(({ source }) => shared.includes(source)) : events;
	const start = after ? visible.findIndex(({ id }) => id === after.id) + 1 : 0;
	return visible.slice(start, start + limit);
}

export function onNewEvent(callback: () => void) {
	listeners.add(callback);
	return () => void listeners.delete(callback);
}

export const listShared = async () => shared;

export async function setSharing(source: string, enabled: boolean) {
	shared = shared.filter((other) => other !== source);
	if (enabled) shared.push(source);
	notify();
}

export async function pauseAll() {
	shared = [];
	notify();
}

export async function sendStatus(type: StatusType, note: string) {
	add('manual', type, note || null);
}

export async function deleteEvent(id: number) {
	events = events.filter((event) => event.id !== id);
	notify();
}

export async function stopSharing() {
	shared = [];
	events = [];
	connections = { token: null, line: null };
	notify();
}

export interface Connections {
	token: { created_at: string; expires_at: string } | null;
	line: { linked_at: string } | null;
}

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
let connections: Connections = {
	token: { created_at: inDays(-3), expires_at: inDays(27) },
	line: { linked_at: inDays(-3) }
};

export const INGEST_URL = 'https://your-project.supabase.co/functions/v1/ingest';
export const getConnections = async () => ({ ...connections });

export async function createToken() {
	connections.token = { created_at: inDays(0), expires_at: inDays(30) };
	return 'demo-token-that-does-nothing';
}

export async function renewToken() {
	if (connections.token) connections.token.expires_at = inDays(30);
}

export async function removeToken() {
	connections.token = null;
}

export async function unlinkLine() {
	connections.line = null;
}

export const createLineCode = async () => '0123456789ab';
export async function changePassword() {}
