// Values kept for `ttlMs`, per key, on a clock the caller supplies. The loader runs again once the value is
// older than the limit; a value that is still loading is shared by every caller; a load that fails is not kept.
export const ttlCache = <Value>(ttlMs: number, now: () => number) => {
	const kept = new Map<string, { at: number; value: Promise<Value> }>();

	return (key: string, load: () => Promise<Value>): Promise<Value> => {
		const hit = kept.get(key);

		if (hit && now() - hit.at < ttlMs) {
			return hit.value;
		}

		const entry = { at: now(), value: load() };

		kept.set(key, entry);
		entry.value.catch(() => {
			if (kept.get(key) === entry) {
				kept.delete(key);
			}
		});

		return entry.value;
	};
};
