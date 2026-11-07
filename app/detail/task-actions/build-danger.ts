import type { Rpc } from "../../shared/index.js";
import type { TaskActionHelpers, TaskActions, WriteOptions } from "./types.js";

const INLINE: WriteOptions = { inline: true };

export const buildDanger = (
	rpc: Rpc,
	helpers: TaskActionHelpers,
): TaskActions["danger"] => {
	const { write } = helpers;

	return {
		onRelease: () =>
			write(
				(taskKey, version) => rpc.call("release", { key: taskKey, version }),
				INLINE,
			),
		onSetStatus: (status) =>
			write(
				(taskKey, version) =>
					rpc.call("setStatus", {
						key: taskKey,
						version,
						status,
						force: true,
					}),
				INLINE,
			),
		onDelete: helpers.remove,
	};
};
