import { useEffect, useRef, useState } from "react";
import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import { ACCEPT_DELAY_SECONDS, countdown } from "../../src/ui/index.js";
import type { BoardStore } from "../shared/index.js";
import { picksOf } from "./bulk.js";
import { phaseOf } from "./phase.js";
import type { AcceptItem } from "./types.js";
import { useItems } from "./use-items.js";
import { useRun } from "./use-run.js";

/** The dialog's state (ADR 0090): its tasks, the countdown after «Да, применить» and the run after it. Nothing
 * runs before the countdown is out; «Отменить», Escape or closing the dialog stops it. */
export const useAccept = (
	rows: readonly BoardRow[],
	board: BoardStore,
	layout: BoardLayout | null,
) => {
	const items = useItems(rows, board, layout);
	const runner = useRun();
	const [left, setLeft] = useState<number | null>(null);
	const stop = useRef<(() => void) | null>(null);

	useEffect(() => () => stop.current?.(), []);

	const cancel = () => {
		stop.current?.();
		stop.current = null;
		setLeft(null);
	};

	const confirm = (all: readonly AcceptItem[]) => {
		stop.current = countdown(ACCEPT_DELAY_SECONDS, setLeft, () => {
			stop.current = null;
			setLeft(null);
			void runner.run(picksOf(all), all.length);
		});
	};

	const retry = (item: AcceptItem) =>
		void runner.run([{ loaded: item, index: item.row.recommended }], 1);

	return {
		...runner,
		items,
		left,
		phase: phaseOf(left, runner.busy, runner.summary),
		confirm,
		cancel,
		retry,
	};
};
