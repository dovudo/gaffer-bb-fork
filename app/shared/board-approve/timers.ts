// One timeout per key; a newer one on the same key replaces it.
export const createTimers = () => {
	const timers = new Map<string, ReturnType<typeof setTimeout>>();

	const replace = (key: string, run: () => void, delay: number) => {
		clearTimeout(timers.get(key));
		timers.set(
			key,
			setTimeout(() => {
				timers.delete(key);
				run();
			}, delay),
		);
	};

	const clear = () => {
		for (const timer of timers.values()) {
			clearTimeout(timer);
		}

		timers.clear();
	};

	return { replace, clear };
};
