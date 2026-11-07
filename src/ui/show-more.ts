import { Stage } from "../board/ui.js";

const LIMIT = 15;
const TRUNCATED: ReadonlySet<string> = new Set([Stage.Done, Stage.Canceled]);

// Keyed by stage id; only the kanban done and canceled columns are truncated.
export const shownRows = <Row>(
	stage: string,
	rows: readonly Row[],
	expanded: boolean,
) => {
	if (expanded || !TRUNCATED.has(stage) || rows.length <= LIMIT) {
		return { shown: rows, hidden: 0 };
	}

	return { shown: rows.slice(0, LIMIT), hidden: rows.length - LIMIT };
};
