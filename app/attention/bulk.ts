import {
	AcceptLook,
	type AcceptResult,
	AcceptState,
	checkedByDefault,
	lookOf,
} from "../../src/ui/index.js";
import type { Loaded } from "./load.js";

export type BulkPick = { loaded: Loaded; index: number };

// What the panel holds per row: whether it is ticked and which option it applies.
export type Choice = { checked: boolean; index: number };

type Choices = Readonly<Record<string, Choice>>;
type Results = Readonly<Record<string, AcceptResult>>;

export const firstChoices = (loaded: readonly Loaded[]): Choices =>
	Object.fromEntries(
		loaded.map((item) => [
			item.row.key,
			{ checked: checkedByDefault(item.row), index: item.row.recommended },
		]),
	);

// The rows still in the list: an applied row leaves it.
export const shownOf = (loaded: readonly Loaded[], results: Results) =>
	loaded.filter((item) => results[item.row.key]?.state !== AcceptState.Done);

// The rows «Принять N» applies: ticked, still in the list, with an option the panel can run.
export const picksOf = (
	shown: readonly Loaded[],
	choices: Choices,
): BulkPick[] =>
	shown.flatMap((loaded) => {
		const choice = choices[loaded.row.key];

		return choice?.checked &&
			lookOf(loaded.row, choice.index) !== AcceptLook.Open
			? [{ loaded, index: choice.index }]
			: [];
	});

// A refused row is unticked: the next «Принять N» leaves it to its «Повторить».
export const settle = (
	choices: Choices,
	key: string,
	result: AcceptResult,
): Choices => {
	const choice = choices[key];

	return choice && result.state === AcceptState.Refused
		? { ...choices, [key]: { ...choice, checked: false } }
		: choices;
};
