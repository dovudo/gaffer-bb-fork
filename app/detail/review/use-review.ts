import { useState } from "react";
import { useTaskActions } from "../task-actions/index.js";

type Busy = "approve" | "changes" | "rebuild";

export const useReview = () => {
	const actions = useTaskActions();
	const [asking, setAsking] = useState(false);
	const [comment, setComment] = useState("");
	const [busy, setBusy] = useState<Busy | null>(null);
	const [error, setError] = useState<string | null>(null);

	const start = async (which: Busy, action: () => Promise<string | null>) => {
		setBusy(which);
		setError(null);

		try {
			const message = await action();

			setError(message);

			return message;
		} finally {
			setBusy(null);
		}
	};

	/** The form closes and clears only on success; an error shows under the buttons. */
	const run = async (which: Busy, action: () => Promise<string | null>) => {
		if ((await start(which, action)) === null) {
			setAsking(false);
			setComment("");
		}
	};

	const approve = () =>
		run("approve", async () => {
			await actions.approve();

			return null;
		});

	return {
		asking,
		setAsking,
		comment,
		setComment,
		busy,
		error,
		approve,
		changes: (text: string) =>
			run("changes", () => actions.requestChanges(text)),
		rebuild: () => void start("rebuild", actions.rebuild),
	};
};
