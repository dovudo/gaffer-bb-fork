import type { Ref } from "react";
import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import { ErrorLine } from "../shared/index.js";
import { askOf } from "./ask-of.js";
import { CardActions } from "./card-actions.js";
import { CardAsk } from "./card-ask.js";
import { CardFacts } from "./card-facts.js";
import { CardHead } from "./card-head.js";
import { CardInstruct } from "./card-instruct.js";
import type { Board, CardModel } from "./types.js";
import { useCardPick } from "./use-card-pick.js";

export type CardProps = {
	row: BoardRow;
	layout: BoardLayout;
	board: Board;
	onOpen: (key: string) => void;
	// A write went through: the next task is selected.
	onSettled: () => void;
	actionsRef: Ref<HTMLFieldSetElement>;
};

// The decision card in the order the owner reads it (ADR 0091): goal, what was done, what is now, the question
// with its options, the actions.
export const CardBody = (props: CardProps & { model: CardModel }) => {
	const { row, model } = props;
	const ask = askOf(row, model);
	const card = useCardPick(row, model, ask, props.board, props);
	const { step } = card;

	return (
		<article className="min-w-0 flex-1 space-y-4 rounded-lg border border-border p-4">
			<CardHead row={row} layout={props.layout} model={model} />
			<CardFacts row={row} model={model} />
			{ask && <CardAsk ask={ask} busy={step.busy} pick={card.pick} />}
			<CardActions
				ask={ask}
				busy={step.busy}
				pick={card.pick}
				instruct={card.write}
				threadId={model.packet?.threadId ?? model.detail.thread?.id ?? null}
				open={() => props.onOpen(row.key)}
				ref={props.actionsRef}
			/>
			{card.writing && (
				<CardInstruct
					ref={card.box}
					with={card.withLabel}
					busy={step.busy !== null}
					send={card.send}
				/>
			)}
			<ErrorLine message={step.error} />
		</article>
	);
};
