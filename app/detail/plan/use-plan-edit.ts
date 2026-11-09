import { useRpc } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import type { rpcContract } from "../../../src/board/index.js";

const message = (cause: unknown) =>
	cause instanceof Error ? cause.message : String(cause);

// The plan edits of one goal; each call returns the new plan, shown at once, and a refusal shows inline.
export const usePlanEdit = (
	taskKey: string,
	onPlan: (plan: unknown) => void,
) => {
	const rpc = useRpc<typeof rpcContract>();
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const run = async (work: () => Promise<unknown>) => {
		setBusy(true);
		setError(null);

		try {
			onPlan(await work());
		} catch (cause) {
			setError(message(cause));
		} finally {
			setBusy(false);
		}
	};

	return {
		error,
		busy,
		rename: (ref: string, title: string) =>
			run(() => rpc.call("planEdit", { key: taskKey, ref, title })),
		describe: (ref: string, description: string) =>
			run(() => rpc.call("planEdit", { key: taskKey, ref, description })),
		remove: (ref: string, rewire: boolean) =>
			run(() => rpc.call("planRemove", { key: taskKey, ref, rewire })),
	};
};
