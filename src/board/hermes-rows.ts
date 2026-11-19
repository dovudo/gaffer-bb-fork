import { itemOf } from "../hermes/index.js";
import type { Store } from "../store/index.js";
import { HERMES_FALLBACK, hermesLine } from "../ui/hermes-line.js";

// The board fields of each mirrored Hermes task (ADR 0071), by task id: the line its card shows in Needs you.
export const hermesRows = (store: Pick<Store, "listHermes">) =>
	new Map(
		store.listHermes().map((link) => {
			const item = itemOf(link);

			return [
				link.taskId,
				{ hermes: { line: item ? hermesLine(item) : HERMES_FALLBACK } },
			];
		}),
	);
