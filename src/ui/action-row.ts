import { Tone } from "../board/ui.js";
import { FaceTone } from "./face-tone.js";

// How many actions a row shows as buttons; the rest go to its "⋯" menu.
export const ROW_BUTTONS = 3;

interface RowAction {
	effect: string;
	tone: Tone;
}

// A row of actions with one primary: the first primary-toned action leads (or the first action when none
// is), destructive ones keep red, every other one is an outline button. Rare actions past `max`, and
// destructive ones when the row is full, go to the menu.
export const actionRow = <Action extends RowAction>(
	actions: readonly Action[],
	max = ROW_BUTTONS,
): {
	shown: { action: Action; tone: FaceTone }[];
	more: Action[];
} => {
	const lead =
		actions.find((action) => action.tone === Tone.Primary) ?? actions[0];
	const ordered = lead
		? [lead, ...actions.filter((action) => action !== lead)]
		: [];
	const fits = ordered.length <= max;
	const safe = ordered.filter(
		(action) => fits || action.tone !== Tone.Destructive,
	);
	const shown = safe.slice(0, fits ? max : max - 1);

	return {
		shown: shown.map((action) => ({
			action,
			tone:
				action === lead && action.tone !== Tone.Destructive
					? FaceTone.Primary
					: action.tone === Tone.Destructive
						? FaceTone.Danger
						: FaceTone.Default,
		})),
		more: ordered.filter((action) => !shown.includes(action)),
	};
};
