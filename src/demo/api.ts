import type { StatusEvent, StatusType } from '../lib/status.ts';

// An in-memory stand-in for src/lib/api.ts. Everything in here is invented.

let nextId = 1;
let sharing = true;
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

/** Claude, as the partner, does the next thing. Nothing is sent while sharing is off. */
export function partnerActs() {
	if (!sharing) return;
	const [source, type, note] = story[step++ % story.length];
	add(source, type, note);
}

/** Whose screen is open. The real app knows this from the signed-in account. */
let viewing = true;
export function openAs(role: 'viewer' | 'sender') {
	viewing = role === 'viewer';
}

export async function listEvents(limit: number, after?: StatusEvent): Promise<StatusEvent[]> {
	if (viewing && !sharing) return [];
	const start = after ? events.findIndex(({ id }) => id === after.id) + 1 : 0;
	return events.slice(start, start + limit);
}

export function onNewEvent(callback: () => void) {
	listeners.add(callback);
	return () => void listeners.delete(callback);
}

export const isSharing = async () => sharing;

export async function setSharing(enabled: boolean) {
	sharing = enabled;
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
	sharing = false;
	events = [];
	notify();
}
