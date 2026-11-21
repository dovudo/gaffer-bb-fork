import { useRpc } from "@get-bb/plugin-sdk/app";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type { rpcContract } from "../../src/board/index.js";
import { messageOf } from "../shared/index.js";

type Thread = { threadId: string; note: string | null };

// The manager's one thread: opened when the panel opens (bb starts it the first time), replaced by «Новая
// сессия», told the board now by «Обновить контекст».
export const useManager = () => {
	const rpc = useRpc<typeof rpcContract>();
	const [thread, setThread] = useState<Thread | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const run = useCallback(
		async (call: () => Promise<Thread>, done?: string) => {
			setBusy(true);
			setError(null);

			try {
				setThread(await call());

				if (done) {
					toast.success(done);
				}
			} catch (cause) {
				setError(messageOf(cause));
			} finally {
				setBusy(false);
			}
		},
		[],
	);

	useEffect(() => {
		void run(() => rpc.call("managerOpen", {}));
	}, [rpc, run]);

	return {
		thread,
		error,
		busy,
		retry: () => void run(() => rpc.call("managerOpen", {})),
		renew: () =>
			void run(
				() => rpc.call("managerNew", {}),
				"Новая сессия менеджера начата",
			),
		refresh: () =>
			void run(
				() => rpc.call("managerRefresh", {}),
				"Менеджер получил свежую сводку доски",
			),
	};
};
