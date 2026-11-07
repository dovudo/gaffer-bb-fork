import { useEffect, useRef } from "react";

// A ref that always holds the value of the latest committed render, so a long-lived
// listener or async loop can read it without resubscribing.
export const useLatestRef = <Value>(value: Value) => {
	const ref = useRef(value);

	useEffect(() => {
		ref.current = value;
	});

	return ref;
};
