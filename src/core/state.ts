import { type CoreRetry, type CoreRuntime, CoreStatus } from "./types.js";

// On globalThis: Node keeps the core module across a plugin reload, so a reload must see the core that already runs.
declare global {
	var gafferBbCore: CoreRuntime | undefined;
}

const initial: CoreRuntime = { status: CoreStatus.Stopped, message: null };

export const getRuntime = (): CoreRuntime => globalThis.gafferBbCore ?? initial;

export const setRuntime = (
	status: CoreStatus,
	message: string | null = null,
	retry: CoreRetry | null = null,
) => {
	globalThis.gafferBbCore = retry
		? { status, message, retry }
		: { status, message };
};

export const isReady = () => getRuntime().status === CoreStatus.Ready;

export const isRunning = () =>
	getRuntime().status === CoreStatus.Starting || isReady();
