import { useCallback, useState } from "react";

// UI preferences of the Gaffer page (panel width, collapsed columns, Focus choices) kept in
// localStorage, so they survive reloads on this browser.
const PREFIX = "gaffer-board:";

export type Guard<Value> = (value: unknown) => value is Value;

// The saved value under `key`; a bad or missing entry gives `fallback`.
export const readPersisted = <Value>(
	key: string,
	fallback: Value,
	isValue: Guard<Value>,
): Value => {
	try {
		const raw = localStorage.getItem(PREFIX + key);

		if (raw === null) {
			return fallback;
		}

		const parsed: unknown = JSON.parse(raw);

		return isValue(parsed) ? parsed : fallback;
	} catch {
		return fallback;
	}
};

// When storage is full or blocked the value lives for this session only.
export const writePersisted = (key: string, value: unknown) => {
	try {
		localStorage.setItem(PREFIX + key, JSON.stringify(value));
	} catch {
		// Storage full or blocked: keep the value for this session only.
	}
};

export const usePersistentState = <Value>(
	key: string,
	fallback: Value,
	isValue: Guard<Value>,
) => {
	const [value, setValue] = useState<Value>(() =>
		readPersisted(key, fallback, isValue),
	);
	const update = useCallback(
		(next: Value | ((current: Value) => Value)) =>
			setValue((current) => {
				const resolved = next instanceof Function ? next(current) : next;

				writePersisted(key, resolved);

				return resolved;
			}),
		[key],
	);

	return [value, update] as const;
};
