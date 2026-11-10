import { useState } from "react";
import { messageOf } from "../shared/index.js";

// Runs a write: busy while it runs, its refusal kept as `note` (as the server wrote it), `changed` after it succeeds.
export const useGuard = (changed: () => void) => {
	const [busy, setBusy] = useState(false);
	const [note, setNote] = useState<string | null>(null);

	const guard = (work: () => Promise<unknown>) => {
		setBusy(true);
		setNote(null);
		work()
			.then(changed)
			.catch((cause: unknown) => setNote(messageOf(cause)))
			.finally(() => setBusy(false));
	};

	return { busy, note, guard };
};
