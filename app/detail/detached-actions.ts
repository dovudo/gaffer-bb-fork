import { ButtonId } from "../../src/board/ui.js";
import { messageOf, type Rpc } from "../shared/index.js";
import type { BoardStore } from "../shared/types/index.js";
import { detailStore } from "./panel/store.js";
import { writeDetail } from "./panel/write-detail.js";
import { buildTaskActions } from "./task-actions/build.js";
import { runDetailCall, type TaskActions } from "./task-actions/index.js";

const OPEN_IT = "Откройте задачу: это действие делается из её панели.";

// The investigate RPC waits a while for the new thread; past that the investigation has still started.
const STARTING = /investigation is starting/;

/**
 * The task actions of a task the panel does not show (ADR 0074), built from the same helpers as the panel's: a
 * person's write through the board's act, versioned writes against `version`, Approve through the board's
 * optimistic approve, Investigate through its RPC without opening its thread. A refused approval throws, so the
 * caller sees its reason.
 */
export const detachedActions = (
	rpc: Rpc,
	board: Pick<BoardStore, "act" | "markHuman" | "approve">,
	key: string,
	version: number,
): TaskActions => {
	const human = <Result>(taskKey: string, call: () => Promise<Result>) => {
		board.markHuman(taskKey);

		return board.act(call);
	};

	return buildTaskActions(rpc, key, {
		mutate: (taskKey, call) =>
			runDetailCall(detailStore, taskKey, () => human(taskKey, call)),
		write: writeDetail(human, key, version),
		approve: async (taskKey) => {
			await board.approve(taskKey);
		},
		remove: async () => OPEN_IT,
		investigate: async () => {
			try {
				await human(key, () => rpc.call(ButtonId.Investigate, { key }));

				return null;
			} catch (cause) {
				const message = messageOf(cause);

				return STARTING.test(message) ? null : message;
			}
		},
	});
};
