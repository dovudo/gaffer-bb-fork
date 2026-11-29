import { useRpc } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import { type AcceptResult, applyInOrder } from "../../src/ui/index.js";
import type { Board } from "./types.js";

type Results = Readonly<Record<string, AcceptResult>>;

// «Начать выбранные»: each ticked proposal is accepted one after another through the task panel's own path
// (proposalAccept, ADR 0063); a refusal is reported on its row and never stops the rows after it.
export const useStartBulk = (board: Board) => {
	const rpc = useRpc<typeof rpcContract>();
	const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
	const [results, setResults] = useState<Results>({});
	const [running, setRunning] = useState(false);

	const toggle = (key: string) => {
		const next = new Set(checked);

		if (!next.delete(key)) {
			next.add(key);
		}

		setChecked(next);
	};

	const start = async (keys: readonly string[]) => {
		setRunning(true);
		await applyInOrder(
			keys,
			async (key) => {
				await board.act(() => rpc.call("proposalAccept", { key }));

				return null;
			},
			(key, result) => setResults((before) => ({ ...before, [key]: result })),
		);
		setChecked(new Set());
		setRunning(false);
	};

	return { checked, setChecked, toggle, results, running, start };
};
