import type { BoardRow } from "../../src/board/ui.js";
import {
	cardFacts,
	FOCUS_TAG,
	focusTagOf,
	waitedRu,
} from "../../src/ui/index.js";
import { useProjects } from "../shared/index.js";
import type { CardModel } from "./types.js";

// The card's first lines: the goal in one line, then the project, the kind of decision (in Russian, whatever the
// flow's stage title) and how long the task waits.
export const CardHead = (props: { row: BoardRow; model: CardModel }) => {
	const { row } = props;
	const project = useProjects().tagOf(row.tracker)?.name;
	const since = row.waitingSince ?? null;
	const meta = [
		row.key,
		project,
		FOCUS_TAG[focusTagOf(row)],
		since === null ? null : `ждёт ${waitedRu(since, Date.now())}`,
	].filter((part) => part !== null && part !== undefined);

	return (
		<header className="space-y-1">
			<p className="text-xs text-muted-foreground">{meta.join(" · ")}</p>
			<h3 className="text-base font-semibold leading-snug">{row.title}</h3>
			<p className="text-sm">
				<span className="text-muted-foreground">Цель: </span>
				{cardFacts(row, props.model).goal}
			</p>
		</header>
	);
};
