import { useState } from "react";
import type { Stage } from "../../../src/board/ui.js";
import type { DangerHandlers, Mode } from "./types.js";

export const useDanger = (handlers: DangerHandlers, initial: Stage) => {
	const [mode, setMode] = useState<Mode | null>(null);
	const [status, setStatus] = useState<Stage>(initial);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [refused, setRefused] = useState(false);

	const pick = (next: Mode) => {
		setMode(mode === next ? null : next);
		setError(null);
		setRefused(false);
	};

	const run = async (action: () => Promise<string | null>) => {
		setBusy(true);
		setError(null);

		try {
			const message = await action();

			setError(message);

			if (message === null) {
				setMode(null);
			}

			return message;
		} finally {
			setBusy(false);
		}
	};

	const remove = async (force: boolean) => {
		const message = await run(() => handlers.onDelete(force));

		setRefused(message !== null && !force);
	};

	return {
		mode,
		setMode,
		status,
		setStatus,
		busy,
		error,
		refused,
		pick,
		run,
		remove,
	};
};
