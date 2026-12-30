export const PAGE_SIZE = 50;
export const NOTE_MAX = 140;

export const STATUSES = [
	{ type: 'free', label: 'Free' },
	{ type: 'busy', label: 'Busy' },
	{ type: 'gaming', label: 'Gaming' },
	{ type: 'sleeping', label: 'Sleeping' }
] as const;

export type StatusType = (typeof STATUSES)[number]['type'];

export interface StatusEvent {
	id: number;
	source: string;
	type: string;
	note: string | null;
	occurred_at: string;
}

export function statusLabel(type: string): string {
	return STATUSES.find((status) => status.type === type)?.label ?? type;
}

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export function timeAgo(iso: string, now: number): string {
	const minutes = Math.floor((now - Date.parse(iso)) / 60_000);
	if (minutes < 1) return 'just now';
	if (minutes < 60) return relative.format(-minutes, 'minute');
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return relative.format(-hours, 'hour');
	return relative.format(-Math.floor(hours / 24), 'day');
}

/** Keyset filter for "rows older than this one" in (occurred_at, id) descending order. */
export function olderThan(last: Pick<StatusEvent, 'id' | 'occurred_at'>): string {
	const at = `"${last.occurred_at}"`;
	return `occurred_at.lt.${at},and(occurred_at.eq.${at},id.lt.${last.id})`;
}
