import type { BoardRow } from "../../src/board/ui.js";
import { usePersistentState } from "../shared/index.js";
import { StartBar } from "./start-bar.js";
import { StartRow } from "./start-row.js";
import type { Board } from "./types.js";
import { useStartBulk } from "./use-start-bulk.js";

const isFlag = (value: unknown): value is boolean => typeof value === "boolean";

// «Что начинать»: every start question in one compact list, folded or open as the owner left it.
export const StartSection = (props: {
	rows: readonly BoardRow[];
	snoozed: number;
	board: Board;
	onOpen: (key: string) => void;
	snooze: (proposalIds: readonly string[]) => void;
	unsnooze: () => void;
}) => {
	const [folded, setFolded] = usePersistentState(
		"focusStartFolded",
		false,
		isFlag,
	);
	const bulk = useStartBulk(props.board);

	if (props.rows.length === 0 && props.snoozed === 0) {
		return null;
	}

	return (
		<section aria-label="Что начинать" className="space-y-1">
			<button
				type="button"
				aria-expanded={!folded}
				onClick={() => setFolded(!folded)}
				className="text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				{folded ? "▸" : "▾"} Что начинать · {props.rows.length}
			</button>
			{!folded && (
				<>
					<StartBar {...props} bulk={bulk} />
					<ul className="divide-y divide-border">
						{props.rows.map((row) => (
							<StartRow
								key={row.key}
								row={row}
								checked={bulk.checked.has(row.key)}
								result={bulk.results[row.key]}
								onToggle={bulk.toggle}
								onOpen={props.onOpen}
							/>
						))}
					</ul>
				</>
			)}
		</section>
	);
};
