// The calm one-row toolbar (ADR 0090): the order of the view switch, the «Ждут меня» chip, the folding filter box
// and what the gear does. Browser-safe.
import { isAllTracker } from "../board/ui.js";
import { VIEW_KEYS } from "./route.js";
import type { View } from "./types.js";

// The view switch, left to right. A new view (the coming Focus) goes in here, first.
export const VIEW_ORDER: readonly View[] = ["board", "list", "activity"];

// The letter that shows `view` (VIEW_KEYS), for its tooltip.
export const viewKey = (view: View): string | undefined =>
	Object.keys(VIEW_KEYS).find((letter) => VIEW_KEYS[letter] === view);

export const WAITING_LABEL = "Ждут меня";

// The one number of the chip: needs you, review and questions together.
export const waitingTotal = (counts: {
	needsYou: number;
	review?: number;
	questions?: number;
}) => counts.needsYou + (counts.review ?? 0) + (counts.questions ?? 0);

// The filter box is open while it has the focus or any text; else it is a search icon.
export const searchExpanded = (focused: boolean, text: string) =>
	focused || text !== "";

export enum SettingsMode {
	// No project yet: the gear is off.
	None = "none",
	// A project's board: the gear opens its Settings.
	Open = "open",
	// «Все проекты»: the gear asks which project.
	Pick = "pick",
}

export const settingsMode = (trackerId: string | null): SettingsMode => {
	if (trackerId === null) {
		return SettingsMode.None;
	}

	return isAllTracker(trackerId) ? SettingsMode.Pick : SettingsMode.Open;
};
