import type { KeyTarget } from "./hotkeys-target.js";
import { VIEW_KEYS } from "./route.js";
import type { View } from "./types.js";

export interface KeyInput {
	key: string;
	metaKey: boolean;
	ctrlKey: boolean;
	altKey: boolean;
	defaultPrevented: boolean;
}

export type SelectionKeyAction =
	| { kind: "open"; key: string }
	| { kind: "select"; key: string };

export type PageKeyAction =
	| { kind: "blurSearch" }
	| { kind: "closeThread" }
	| { kind: "closeTask" }
	| { kind: "focusSearch" }
	| { kind: "view"; view: View };

export interface PageKeyState {
	onSearch: boolean;
	typing: boolean;
	hasThread: boolean;
	hasTask: boolean;
	hasTracker: boolean;
}

const hasModifier = (event: KeyInput) =>
	event.metaKey || event.ctrlKey || event.altKey;

const stepOf = (key: string) => {
	if (key === "j" || key === "ArrowDown") {
		return 1;
	}

	return key === "k" || key === "ArrowUp" ? -1 : 0;
};

export const selectionKeyAction = (
	event: KeyInput,
	target: KeyTarget,
	keys: readonly string[],
	selected: string | null,
): SelectionKeyAction | null => {
	if (event.defaultPrevented || hasModifier(event) || target === "control") {
		return null;
	}
	if (event.key === "Enter") {
		return selected === null ? null : { kind: "open", key: selected };
	}

	const arrow = event.key === "ArrowDown" || event.key === "ArrowUp";
	const step = stepOf(event.key);

	if ((arrow && target !== "card") || step === 0 || keys.length === 0) {
		return null;
	}

	const at = selected === null ? -1 : keys.indexOf(selected);
	const first = step > 0 ? 0 : keys.length - 1;
	const next =
		at === -1 ? first : Math.min(keys.length - 1, Math.max(0, at + step));
	const key = keys[next];

	return key === undefined ? null : { kind: "select", key };
};

const escapeAction = (state: PageKeyState): PageKeyAction | null => {
	if (state.onSearch) {
		return { kind: "blurSearch" };
	}
	if (state.typing) {
		return null;
	}
	if (state.hasThread) {
		return { kind: "closeThread" };
	}

	return state.hasTask && state.hasTracker ? { kind: "closeTask" } : null;
};

export const pageKeyAction = (
	event: KeyInput,
	state: PageKeyState,
): PageKeyAction | null => {
	if (hasModifier(event)) {
		return null;
	}
	if (event.key === "Escape") {
		return escapeAction(state);
	}
	if (state.typing || !state.hasTracker) {
		return null;
	}
	if (event.key === "/") {
		return { kind: "focusSearch" };
	}

	const view = VIEW_KEYS[event.key];

	return view ? { kind: "view", view } : null;
};

export const claimsEscape = (event: KeyInput) =>
	event.key === "Escape" && !hasModifier(event);
