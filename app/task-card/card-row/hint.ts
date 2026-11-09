import { Column, type TaskDetail } from "../../../src/board/ui.js";
import { kanbanColumnOf, nowHint } from "../../../src/ui/index.js";

export const hintOf = (detail: TaskDetail) =>
	nowHint({
		column: kanbanColumnOf(detail),
		phase: detail.ledger?.phase,
		attempt: detail.ledger?.attempt,
		stopping: detail.stopping,
		blockedBy:
			kanbanColumnOf(detail) === Column.Todo ||
			kanbanColumnOf(detail) === Column.Backlog
				? detail.deps
						.filter((dep) => dep.column !== Column.Done)
						.map((dep) => dep.key)
				: [],
	});
