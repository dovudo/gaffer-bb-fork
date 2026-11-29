import { useMemo } from "react";
import type {
	ActivityEvent,
	BoardLayout,
	BoardRow,
} from "../../src/board/ui.js";
import { latestLines, runningLine, titleOf } from "../../src/ui/index.js";
import { RunningRow } from "./running-row.js";
import type { Board } from "./types.js";

// «Идёт сейчас»: the tasks with an engine step running, longest-running first.
export const RunningSection = (props: {
	rows: readonly BoardRow[];
	layout: BoardLayout;
	events: readonly ActivityEvent[] | null;
	board: Board;
	onOpen: (key: string) => void;
}) => {
	const lines = useMemo(() => latestLines(props.events ?? []), [props.events]);

	if (props.rows.length === 0) {
		return null;
	}

	return (
		<section aria-label="Идёт сейчас" className="space-y-1">
			<h2 className="text-sm font-semibold">
				Идёт сейчас · {props.rows.length}
			</h2>
			<ul className="divide-y divide-border">
				{props.rows.map((row) => {
					const stage = titleOf(props.layout, row.stage);

					return (
						<RunningRow
							key={row.key}
							row={row}
							stage={stage}
							line={runningLine(lines, row.key, stage)}
							board={props.board}
							onOpen={props.onOpen}
						/>
					);
				})}
			</ul>
		</section>
	);
};
