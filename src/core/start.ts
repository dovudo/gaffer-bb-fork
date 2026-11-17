import { setRuntime } from "./state.js";
import { CoreStatus, type CoreSteps } from "./types.js";

const APP_NAME = "gaffer-bb";

const untilAborted = (signal: AbortSignal) =>
	new Promise<void>((resolve) => {
		if (signal.aborted) {
			resolve();
			return;
		}

		signal.addEventListener("abort", () => resolve(), { once: true });
	});

// Postgres and the core run until the signal aborts; the core stops first, then Postgres. Returns the failure
// text when the start failed (Postgres is stopped again then), null after a clean stop.
export const runCore = async (
	steps: CoreSteps,
	signal: AbortSignal,
): Promise<string | null> => {
	setRuntime(CoreStatus.Starting, "starting");

	try {
		const core = await steps.load();
		const postgres = await steps.startPostgres();

		try {
			const handle = await core.startCore({
				databaseUrl: postgres.databaseUrl,
				appName: APP_NAME,
			});
			setRuntime(CoreStatus.Ready);
			await untilAborted(signal);
			setRuntime(CoreStatus.Stopped, "stopped");
			await handle.stop();
		} finally {
			await postgres.stop();
		}

		return null;
	} catch (error) {
		const text = `failed: ${error instanceof Error ? error.message : String(error)}`;
		setRuntime(CoreStatus.Failed, text);

		return text;
	}
};
