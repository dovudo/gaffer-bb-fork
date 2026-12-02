import { useState } from "react";

// The suggestions ticked for the bulk actions, by identifier.
export const usePicked = () => {
	const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());

	const pick = (identifier: string, on: boolean) =>
		setPicked((current) => {
			const next = new Set(current);

			if (on) {
				next.add(identifier);
			} else {
				next.delete(identifier);
			}

			return next;
		});

	return { picked, pick, clear: () => setPicked(new Set()) };
};
