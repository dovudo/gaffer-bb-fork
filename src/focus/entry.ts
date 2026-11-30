import type { BoardLayout, BoardRow } from "../board/ui.js";
import {
	askOf,
	type CardModel,
	cardFacts,
	FocusSection,
	loadCardModel,
	startAsk,
} from "../ui/index.js";
import { itemOf } from "./item.js";
import type { FocusSource, QueueItem, QueueSection } from "./types.js";

// One wait with what runs it: a decision's card model (null for a start question).
export type WaitEntry = {
	row: BoardRow;
	section: QueueSection;
	model: CardModel | null;
	item: QueueItem;
};

export const startEntry = (source: FocusSource, row: BoardRow): WaitEntry => ({
	row,
	section: FocusSection.Start,
	model: null,
	item: itemOf(source, row, FocusSection.Start, {
		ask: startAsk(row.proposal ?? { summary: "" }),
		facts: null,
	}),
});

// A decision read as the Focus card reads it (loadCardModel, askOf, cardFacts).
export const decideEntry = async (
	source: FocusSource,
	layout: BoardLayout | null,
	row: BoardRow,
): Promise<WaitEntry> => {
	const model = await loadCardModel(source.reads, layout, row);
	const asked = { ask: askOf(row, model), facts: cardFacts(row, model) };

	return {
		row,
		section: FocusSection.Decide,
		model,
		item: itemOf(source, row, FocusSection.Decide, asked),
	};
};

// A decision whose card could not be read is listed with nothing to pick, never dropped.
export const unreadEntry = (source: FocusSource, row: BoardRow): WaitEntry => ({
	row,
	section: FocusSection.Decide,
	model: null,
	item: itemOf(source, row, FocusSection.Decide, { ask: null, facts: null }),
});
