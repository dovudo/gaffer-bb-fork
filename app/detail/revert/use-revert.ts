import { useState } from "react";
import { useTaskActions } from "../task-actions/index.js";

/** The confirm step closes only on success; an error shows under the buttons. */
export const useRevert = () => {
	const actions = useTaskActions();
	const [confirming, setConfirming] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const run = async (cancel: boolean) => {
		setBusy(true);
		setError(null);

		try {
			const message = await actions.revert(cancel);

			setError(message);

			if (message === null) {
				setConfirming(false);
			}
		} finally {
			setBusy(false);
		}
	};

	return { confirming, setConfirming, busy, error, run };
};
