import { supabase } from './supabase.ts';
import { olderThan, PAGE_SIZE, type StatusEvent } from './status.ts';

/** The timeline both screens show. Access rules decide which rows each account receives. */
export class Feed {
	events = $state<StatusEvent[]>([]);
	hasMore = $state(false);
	loaded = $state(false);
	error = $state('');
	// Ignores a slow response that arrives after a newer request.
	#request = 0;

	#query(limit: number) {
		return supabase
			.from('events')
			.select('id, source, type, note, occurred_at')
			.order('occurred_at', { ascending: false })
			.order('id', { ascending: false })
			.limit(limit);
	}

	/** Reloads what is on screen, so deleted or hidden rows disappear. */
	async refresh() {
		const request = ++this.#request;
		const limit = Math.max(PAGE_SIZE, this.events.length);
		const { data, error } = await this.#query(limit);
		if (request !== this.#request) return;
		if (error) {
			this.error = 'Could not load. What you see may be out of date.';
			return;
		}
		this.events = data;
		this.hasMore = data.length === limit;
		this.loaded = true;
		this.error = '';
	}

	async loadOlder() {
		const last = this.events.at(-1);
		if (!last) return;
		const request = ++this.#request;
		const { data, error } = await this.#query(PAGE_SIZE).or(olderThan(last));
		if (request !== this.#request) return;
		if (error) {
			this.error = 'Could not load older updates.';
			return;
		}
		this.events = [...this.events, ...data];
		this.hasMore = data.length === PAGE_SIZE;
		this.error = '';
	}
}
