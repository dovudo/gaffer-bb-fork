import { actionToast, statusSetToast } from "../../../src/ui/index.js";
import { notifyDone } from "../../shared/index.js";
import type { DangerHandlers } from "./types.js";

type Run = () => Promise<string | null>;

const after = async (run: Run, done: () => void) => {
	const message = await run();

	if (message === null) {
		done();
	}

	return message;
};

// The recovery actions on `key` with their one success toast each.
export const toastingDanger = (
	key: string,
	handlers: DangerHandlers,
): DangerHandlers => ({
	onRelease: () =>
		after(handlers.onRelease, () =>
			notifyDone(key, actionToast("release", key)),
		),
	onSetStatus: (status) =>
		after(
			() => handlers.onSetStatus(status),
			() => notifyDone(key, statusSetToast(key, status)),
		),
	onDelete: (force) =>
		after(
			() => handlers.onDelete(force),
			() => notifyDone(key, actionToast("delete", key)),
		),
});

// The same actions closing their menu once one succeeds; a refusal keeps it open to show the reason.
export const closingDanger = (
	handlers: DangerHandlers,
	close: () => void,
): DangerHandlers => ({
	onRelease: () => after(handlers.onRelease, close),
	onSetStatus: (status) => after(() => handlers.onSetStatus(status), close),
	onDelete: (force) => after(() => handlers.onDelete(force), close),
});
