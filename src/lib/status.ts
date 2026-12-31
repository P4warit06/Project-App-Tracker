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

/** Only "manual" is connected. The others exist as previews in the demo. */
const SOURCES: Record<string, { label: string; types: Record<string, string> }> = {
	manual: {
		label: 'Status',
		types: Object.fromEntries(STATUSES.map(({ type, label }) => [type, label]))
	},
	line: { label: 'LINE', types: { message: 'New message' } },
	place: { label: 'Place', types: { arrived: 'Arrived', left: 'Left' } },
	tiktok: { label: 'TikTok', types: { opened: 'Opened', closed: 'Closed' } },
	roblox: { label: 'Roblox', types: { playing: 'Playing', stopped: 'Stopped' } }
};

export function sourceLabel(source: string): string {
	return SOURCES[source]?.label ?? source;
}

export function statusLabel({ source, type }: Pick<StatusEvent, 'source' | 'type'>): string {
	return SOURCES[source]?.types[type] ?? type;
}

/** The newest event of each source, most recent source first. Expects newest-first input. */
export function latestPerSource(events: StatusEvent[]): StatusEvent[] {
	const seen = new Set<string>();
	return events.filter(({ source }) => !seen.has(source) && seen.add(source));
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
