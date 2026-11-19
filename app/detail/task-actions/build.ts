import { ButtonId } from "../../../src/board/ui.js";
import { runActionCall } from "../../../src/ui/index.js";
import type { Rpc } from "../../shared/index.js";
import { buildDanger } from "./build-danger.js";
import { buildWrites } from "./build-writes.js";
import type { TaskActionHelpers, TaskActions, WriteOptions } from "./types.js";
import { withToasts } from "./with-toasts.js";

const INLINE: WriteOptions = { inline: true };

/** Binds each action to `key`, the task shown, not to a selection still loading; each success toasts once. */
export const buildTaskActions = (
	rpc: Rpc,
	key: string,
	helpers: TaskActionHelpers,
): TaskActions => {
	const { mutate, write } = helpers;

	return withToasts(key, {
		...buildWrites(rpc, helpers),
		approve: () => helpers.approve(key),
		requestChanges: (comment) =>
			mutate(key, () => rpc.call(ButtonId.RequestChanges, { key, comment })),
		revert: (cancel) =>
			mutate(key, () => rpc.call(ButtonId.Revert, { key, cancel })),
		adopt: () => mutate(key, () => rpc.call(ButtonId.Adopt, { key })),
		comment: (body) => mutate(key, () => rpc.call("comment", { key, body })),
		editDescription: (description) =>
			write(
				(taskKey, version) =>
					rpc.call("edit", { key: taskKey, version, description }),
				INLINE,
			),
		update: (change) =>
			write(
				(taskKey, version) =>
					rpc.call("update", { key: taskKey, version, change }),
				INLINE,
			),
		stop: (to) =>
			write(
				(taskKey, version) =>
					to === "canceled"
						? rpc.call(ButtonId.Cancel, { key: taskKey, version })
						: rpc.call("stop", { key: taskKey, version, to }),
				INLINE,
			),
		investigate: helpers.investigate,
		runAction: (effect, comment) =>
			write(
				(taskKey, version) =>
					rpc.call(
						"runAction",
						runActionCall(taskKey, version, effect, comment),
					),
				INLINE,
			),
		danger: buildDanger(rpc, helpers),
	});
};
