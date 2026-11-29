import { useRealtime, useRpc } from "@get-bb/plugin-sdk/app";
import { useCallback, useEffect, useRef, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { Brief } from "../../src/intake/types.js";
import type { IntakeView } from "../../src/intake/view.js";
import { Step, stepOf } from "../../src/ui/index.js";
import { messageOf, usePersistentState } from "../shared/index.js";

// The open interview survives a reload and closing the window: its id is remembered in this browser.
const SESSION_KEY = "intake-session";
const POLL_MS = 2500;
const isId = (value: unknown): value is string | null =>
	value === null || typeof value === "string";

// The interview of the New task window: the remembered session, its state (refetched on gaffer-changed and
// every 2.5 s while the model works), and the calls. Every call reports its error and its busy name.
export const useIntake = () => {
	const rpc = useRpc<typeof rpcContract>();
	const [id, setId] = usePersistentState<string | null>(
		SESSION_KEY,
		null,
		isId,
	);
	const [view, setView] = useState<IntakeView | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState<string | null>(null);
	const ticket = useRef(0);

	const refresh = useCallback(async () => {
		if (id === null) {
			setView(null);

			return;
		}

		ticket.current += 1;

		const mine = ticket.current;

		try {
			const next = await rpc.call("intakeState", { id });

			if (mine === ticket.current) {
				setView(next);
				setError(null);
			}
		} catch (cause) {
			if (mine === ticket.current) {
				setError(messageOf(cause));
			}
		}
	}, [rpc, id]);

	useEffect(() => {
		void refresh();
	}, [refresh]);
	useRealtime("gaffer-changed", () => void refresh());

	const step = stepOf(id === null ? null : view);
	const working = step === Step.Starting || step === Step.Interview;

	useEffect(() => {
		if (!working) {
			return;
		}

		const timer = setInterval(() => void refresh(), POLL_MS);

		return () => clearInterval(timer);
	}, [working, refresh]);

	const guard = useCallback(
		async <Result>(name: string, work: () => Promise<Result>) => {
			setBusy(name);
			setError(null);

			try {
				return await work();
			} catch (cause) {
				setError(messageOf(cause));

				return undefined;
			} finally {
				setBusy(null);
			}
		},
		[],
	);

	const forget = useCallback(() => {
		setId(null);
		setView(null);
	}, [setId]);

	return {
		view: id === null ? null : view,
		// A remembered session whose state has not arrived (or failed to arrive) yet.
		loading: id !== null && view === null && error === null,
		step,
		error,
		busy,
		forget,
		// `preset`: the task's own preset (ADR 0090); null runs on the project's.
		start: (tracker: string, text: string, preset: string | null) =>
			guard("start", async () => {
				const started = await rpc.call("intakeStart", {
					tracker,
					text,
					...(preset === null ? {} : { preset }),
				});

				setView(null);
				setId(started.id);
			}),
		answer: (text: string) =>
			guard("answer", async () => {
				if (id !== null) {
					await rpc.call("intakeAnswer", { id, text });
					await refresh();
				}
			}),
		revise: (comment: string) =>
			guard("revise", async () => {
				if (id !== null) {
					await rpc.call("intakeRevise", { id, comment });
					await refresh();
				}
			}),
		approve: (brief: Brief, acceptRunbook = false, tracker?: string) =>
			guard("approve", async () => {
				if (id !== null) {
					const done = await rpc.call("intakeApprove", {
						id,
						brief,
						...(acceptRunbook ? { acceptRunbook } : {}),
						...(tracker ? { tracker } : {}),
					});

					await refresh();

					return done;
				}

				return undefined;
			}),
		discard: () =>
			guard("discard", async () => {
				if (id !== null) {
					await rpc.call("intakeDiscard", { id });
				}

				forget();
			}),
		// A failed start: the dead session goes away and the same request starts again.
		retry: (view: IntakeView) =>
			guard("start", async () => {
				await rpc.call("intakeDiscard", { id: view.id });

				const started = await rpc.call("intakeStart", {
					tracker: view.tracker,
					text: view.text,
					...(view.preset === null ? {} : { preset: view.preset }),
				});

				setView(null);
				setId(started.id);
			}),
	};
};

export type IntakeState = ReturnType<typeof useIntake>;
