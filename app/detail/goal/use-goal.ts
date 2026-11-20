import { useRpc } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import type { rpcContract } from "../../../src/board/index.js";
import type { GoalPrAct } from "../../../src/board/ui.js";
import { messageOf } from "../../shared/index.js";

type Done = { ok: boolean; message: string | null };

// The goal panel's calls (ADR 0075): which one runs, the refusal or the note it came back with.
export const useGoal = (goalKey: string) => {
	const rpc = useRpc<typeof rpcContract>();
	const [busy, setBusy] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [note, setNote] = useState<string | null>(null);

	const call = async (which: string, work: () => Promise<Done>) => {
		if (busy !== null) {
			return false;
		}

		setBusy(which);
		setError(null);
		setNote(null);

		try {
			const done = await work();

			(done.ok ? setNote : setError)(done.message);

			return done.ok;
		} catch (cause) {
			setError(messageOf(cause));

			return false;
		} finally {
			setBusy(null);
		}
	};

	return {
		busy,
		error,
		note,
		act: (act: GoalPrAct) =>
			call(act, () => rpc.call("goalPrAct", { key: goalKey, act })),
		setBranch: (branch: string) =>
			call("branch", () => rpc.call("goalBranchSet", { key: goalKey, branch })),
	};
};

export type GoalCalls = ReturnType<typeof useGoal>;
