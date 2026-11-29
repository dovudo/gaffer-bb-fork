import { useRef, useState } from "react";
import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import { nextAfter, shownSelection } from "../../src/ui/index.js";
import { useSelectionKeys } from "../shared/index.js";
import { DecisionCard } from "./decision-card.js";
import { QueueRow } from "./queue-row.js";
import type { Board } from "./types.js";

const FOCUSABLE = "button:not([disabled])";

// «Нужно моё решение»: the queue on the left, the selected task's card on the right. j/k (↑/↓ on a row) move
// through the queue; Enter moves the focus to the card's actions.
export const DecideSection = (props: {
	rows: readonly BoardRow[];
	layout: BoardLayout;
	board: Board;
	onOpen: (key: string) => void;
}) => {
	const keys = props.rows.map((row) => row.key);
	const [chosen, setChosen] = useState<string | null>(null);
	const selected = shownSelection(keys, chosen);
	const actions = useRef<HTMLFieldSetElement>(null);
	const row = props.rows.find((item) => item.key === selected);

	useSelectionKeys(keys, {
		selected,
		onSelect: setChosen,
		onOpen: () =>
			actions.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus(),
	});

	return (
		<section aria-label="Нужно моё решение" className="space-y-2">
			<h2 className="text-sm font-semibold">
				Нужно моё решение · {props.rows.length}
			</h2>
			<div className="flex items-start gap-4">
				<ol className="w-72 shrink-0 space-y-1">
					{props.rows.map((item) => (
						<QueueRow
							key={item.key}
							row={item}
							selected={item.key === selected}
							onSelect={setChosen}
						/>
					))}
				</ol>
				{row && (
					<DecisionCard
						key={row.key}
						row={row}
						layout={props.layout}
						board={props.board}
						onOpen={props.onOpen}
						onSettled={() => setChosen(nextAfter(keys, row.key))}
						actionsRef={actions}
					/>
				)}
			</div>
		</section>
	);
};
