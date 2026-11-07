import type { TaskDetail } from "../../../src/board/ui.js";

/** The read-only states; null for the ones that offer a button. */
export const RevertStatus = (props: { revert: TaskDetail["revert"] }) => {
	const { state, sha, reason } = props.revert;

	if (state === "reverted") {
		return (
			<p className="text-xs text-muted-foreground">
				Reverted by{" "}
				<span className="font-mono">{(sha ?? "").slice(0, 12)}</span>
			</p>
		);
	}

	if (state === "pending") {
		return (
			<p className="text-xs text-muted-foreground">
				Revert queued — waiting for the merge queue…
			</p>
		);
	}

	if (state === "parked") {
		return (
			<p className="whitespace-pre-wrap text-xs text-amber-400">
				The revert stopped: {reason ?? ""}
			</p>
		);
	}

	return null;
};
