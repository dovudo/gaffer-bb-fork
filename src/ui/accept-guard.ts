// The guard of «Принять все рекомендации» (ADR 0091): whether the dialog may run a task's recommended option by
// itself, else why the owner looks at it himself. A run that cannot be taken back is never automatic.
import type { AcceptRow } from "./accept-all.js";
import { AcceptLook } from "./accept-look.js";

// Null when the recommendation runs; else the first reason, from the whole task down to the option.
export const guardOf = (row: AcceptRow): AcceptLook | null => {
	const option = row.options[row.recommended];

	if (row.options.length === 0) {
		return AcceptLook.None;
	}

	if (row.stale !== null) {
		return AcceptLook.Stale;
	}

	if (!option || option.open) {
		return AcceptLook.Open;
	}

	if (row.gate) {
		return row.gate;
	}

	if (option.harm) {
		return option.harm;
	}

	if (option.confirm) {
		return AcceptLook.Confirm;
	}

	return option.text ? AcceptLook.Text : null;
};

// What the dialog says it will do for a task: the option and what it leads to.
export const acceptLine = (row: AcceptRow) => {
	const option = row.options[row.recommended];

	if (!option) {
		return "";
	}

	return option.outcome === ""
		? option.label
		: `${option.label} → ${option.outcome}`;
};
