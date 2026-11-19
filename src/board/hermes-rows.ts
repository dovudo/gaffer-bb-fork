import { itemOf } from "../hermes/index.js";
import type { Store } from "../store/index.js";
import { HERMES_FALLBACK, hermesLine } from "../ui/hermes-line.js";
import { HERMES_MOVES } from "../ui/hermes-moves.js";

// A mirrored Hermes task (ADR 0071) is moved only by its Hermes card: the board shows none of its flow's
// `goto` actions (a raw move would not tell Hermes, and the next sync would undo it). The CLI keeps them.

// The board fields of each mirrored task, by task id: the line its card shows in Needs you, and no actions.
export const hermesRows = (store: Pick<Store, "listHermes">) =>
	new Map(
		store.listHermes().map((link) => {
			const item = itemOf(link);

			return [
				link.taskId,
				{
					hermes: { line: item ? hermesLine(item) : HERMES_FALLBACK },
					actions: [],
				},
			];
		}),
	);

export const hermesDetailOf = (
	store: Pick<Store, "hermesByTask">,
	taskId: string,
) => (store.hermesByTask(taskId) ? { hermes: true, actions: [] } : {});

// A move or stage action of the board on a mirrored task is refused in plain words.
export const refuseHermes = (
	store: Pick<Store, "hermesByTask">,
	taskId: string,
) => {
	if (store.hermesByTask(taskId)) {
		throw new Error(HERMES_MOVES);
	}
};
