import { useEffect, useRef, useState } from "react";
import type { BoardRow } from "../../src/board/ui.js";
import type { FocusAsk } from "../../src/ui/index.js";
import type { Board, CardModel } from "./types.js";
import { useCardRun } from "./use-card-run.js";
import { useStep } from "./use-step.js";

// What a press on the card does: an option only the panel runs opens it, one that takes words opens the
// instruction box for them, any other runs now; `send` sends the box's words, with that option or alone.
export const useCardPick = (
	row: BoardRow,
	model: CardModel,
	ask: FocusAsk | null,
	board: Board,
	handlers: { onOpen: (key: string) => void; onSettled: () => void },
) => {
	const run = useCardRun(row, model, board);
	const step = useStep(handlers.onSettled);
	const [writing, setWriting] = useState(false);
	const [pending, setPending] = useState<number | null>(null);
	const box = useRef<HTMLTextAreaElement>(null);

	useEffect(() => {
		if (writing) {
			box.current?.focus();
		}
	}, [writing]);

	const pick = (index: number) => {
		const choice = ask?.choices[index];

		if (choice?.open) {
			handlers.onOpen(row.key);
		} else if (choice?.text) {
			setPending(index);
			setWriting(true);
			box.current?.focus();
		} else if (choice) {
			void step.run(`choice-${index}`, () => run.choose(index));
		}
	};
	const write = () => {
		setPending(null);
		setWriting(true);
	};
	const send = (text: string) =>
		pending === null
			? step.run("instruct", () => run.instruct(text))
			: step.run(`choice-${pending}`, () => run.choose(pending, text));
	const withLabel =
		pending === null ? null : (ask?.choices[pending]?.label ?? null);

	return { step, writing, withLabel, box, pick, write, send };
};
