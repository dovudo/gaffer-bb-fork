import { useRpc } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import type { rpcContract } from "../../../src/board/index.js";
import type { HermesAct } from "../../../src/hermes/act-types.js";
import { messageOf } from "../../shared/index.js";

type Done = { ok: boolean; message: string | null };

// The card's calls into Hermes (through the plugin server): which one runs, Hermes' refusal or note.
export const useHermes = (taskKey: string) => {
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
		answer: (choices: Record<string, number>, text: string | null) =>
			call("answer", () =>
				rpc.call("hermesAnswer", { key: taskKey, choices, text }),
			),
		act: (act: HermesAct) =>
			call(act, () => rpc.call("hermesAct", { key: taskKey, act })),
	};
};

export type HermesCalls = ReturnType<typeof useHermes>;
