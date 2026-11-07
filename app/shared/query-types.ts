export interface FetchLoop {
	// One fetch runs at a time; requests made meanwhile fold into one follow-up.
	request(): void;
	// Takes a ticket. Every fetch, and every ticket, begun before it is stale from now on.
	begin(): number;
	isCurrent(ticket: number): boolean;
	readonly fetching: boolean;
}

export interface FetchLoopHandlers<Value> {
	fetch(): Promise<Value>;
	apply(value: Value): void;
	// `current` is false when a newer ticket was taken while the fetch ran.
	fail(cause: unknown, current: boolean): void;
	// Checked before a response is applied: true drops it and ends the loop until the next request.
	hold?(): boolean;
	idle?(): void;
}

export interface QuerySnapshot<Value = unknown> {
	value: Value | null;
	error: string | null;
	// The fetch said the key does not exist (see QueryStoreOptions.isNotFound).
	notFound: boolean;
}

// A write on one key, taken before its call; see QueryStore.begin.
export interface QueryTicket {
	readonly key: string;
	readonly seq: number;
	// The entry the ticket was taken on; a ticket outlives an entry that was dropped.
	readonly entry: object;
}

export interface QueryStoreOptions<Context = unknown, Value = unknown> {
	fetch(context: Context, key: string): Promise<Value>;
	// A failure that means "no such key": the value is cleared and `notFound` set.
	isNotFound?(cause: unknown): boolean;
}

export interface QueryStore<Context = unknown, Value = unknown> {
	subscribe(key: string, listener: () => void): () => void;
	// The same object until the entry changes, as useSyncExternalStore requires.
	getSnapshot(key: string): QuerySnapshot<Value>;
	// A failure keeps the last value and sets `error`.
	load(context: Context, key: string): void;
	refreshSubscribed(context: Context): void;
	// A `gaffer-changed` event: the first call in a task schedules one refresh and the rest of the burst joins it.
	changed(context: Context): void;
	// Replaces the value (an action's result) and keeps `error`; takes no ticket.
	set(key: string, value: Value): void;
	setError(key: string, error: string | null): void;
	// Takes a ticket on `key` before a write, so fetches begun before it are dropped.
	begin(key: string): QueryTicket;
	isCurrent(ticket: QueryTicket): boolean;
	commit(ticket: QueryTicket, value: Value, error?: string | null): boolean;
	fail(ticket: QueryTicket, cause: unknown): void;
}
