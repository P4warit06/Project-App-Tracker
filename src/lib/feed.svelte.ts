import { listEvents } from '#lib/api.ts';
import { PAGE_SIZE, type StatusEvent } from './status.ts';

/** The timeline both screens show. */
export class Feed {
	events = $state<StatusEvent[]>([]);
	hasMore = $state(false);
	loaded = $state(false);
	error = $state('');
	// Ignores a slow response that arrives after a newer request.
	#request = 0;

	/** Reloads what is on screen, so deleted or hidden rows disappear. */
	async refresh() {
		const limit = Math.max(PAGE_SIZE, this.events.length);
		await this.#load('Could not load. What you see may be out of date.', limit, async () => {
			const events = await listEvents(limit);
			return { events, received: events.length };
		});
	}

	async loadOlder() {
		const last = this.events.at(-1);
		if (!last) return;
		await this.#load('Could not load older updates.', PAGE_SIZE, async () => {
			const older = await listEvents(PAGE_SIZE, last);
			return { events: [...this.events, ...older], received: older.length };
		});
	}

	async #load(
		failure: string,
		limit: number,
		fetch: () => Promise<{ events: StatusEvent[]; received: number }>
	) {
		const request = ++this.#request;
		try {
			const { events, received } = await fetch();
			if (request !== this.#request) return;
			this.events = events;
			this.hasMore = received === limit;
			this.loaded = true;
			this.error = '';
		} catch {
			if (request === this.#request) this.error = failure;
		}
	}
}
