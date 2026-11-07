import { expect, it } from "vitest";
import {
	claimsEscape,
	type KeyInput,
	type PageKeyState,
	pageKeyAction,
	selectionKeyAction,
} from "./hotkeys-keys.js";

const key = (name: string, extra: Partial<KeyInput> = {}): KeyInput => ({
	key: name,
	metaKey: false,
	ctrlKey: false,
	altKey: false,
	defaultPrevented: false,
	...extra,
});

const KEYS = ["A", "B", "C"];

it("selection keys: j and k move through the keys and stop at the ends", () => {
	expect(selectionKeyAction(key("j"), "card", KEYS, "A")).toEqual({
		kind: "select",
		key: "B",
	});
	expect(selectionKeyAction(key("ArrowDown"), "card", KEYS, "C")).toEqual({
		kind: "select",
		key: "C",
	});
	expect(selectionKeyAction(key("k"), "card", KEYS, "B")).toEqual({
		kind: "select",
		key: "A",
	});
	expect(selectionKeyAction(key("ArrowUp"), "card", KEYS, "A")).toEqual({
		kind: "select",
		key: "A",
	});
});

it("selection keys: with nothing (or a hidden key) selected, j picks the first and k the last", () => {
	expect(selectionKeyAction(key("j"), "card", KEYS, null)).toEqual({
		kind: "select",
		key: "A",
	});
	expect(selectionKeyAction(key("k"), "card", KEYS, "Z")).toEqual({
		kind: "select",
		key: "C",
	});
	expect(selectionKeyAction(key("j"), "card", [], null)).toBe(null);
});

it("selection keys: Enter opens the selection, and does nothing without one", () => {
	expect(selectionKeyAction(key("Enter"), "card", KEYS, "B")).toEqual({
		kind: "open",
		key: "B",
	});
	expect(selectionKeyAction(key("Enter"), "card", KEYS, null)).toBe(null);
});

it("selection keys: a handled key, a modifier or a text field leaves the selection alone", () => {
	expect(
		selectionKeyAction(
			key("Enter", { defaultPrevented: true }),
			"card",
			KEYS,
			"B",
		),
	).toBe(null);
	expect(
		selectionKeyAction(key("j", { metaKey: true }), "card", KEYS, "A"),
	).toBe(null);
	expect(
		selectionKeyAction(key("j", { ctrlKey: true }), "card", KEYS, "A"),
	).toBe(null);
	expect(
		selectionKeyAction(key("j", { altKey: true }), "card", KEYS, "A"),
	).toBe(null);
	expect(selectionKeyAction(key("j"), "control", KEYS, "A")).toBe(null);
	expect(selectionKeyAction(key("x"), "card", KEYS, "A")).toBe(null);
});

const idle: PageKeyState = {
	onSearch: false,
	typing: false,
	hasThread: false,
	hasTask: false,
	hasTracker: true,
};

it("page keys: Esc leaves the filter box first, then closes the thread, then the task", () => {
	expect(
		pageKeyAction(key("Escape"), {
			...idle,
			onSearch: true,
			typing: true,
			hasThread: true,
		}),
	).toEqual({
		kind: "blurSearch",
	});
	expect(
		pageKeyAction(key("Escape"), { ...idle, hasThread: true, hasTask: true }),
	).toEqual({ kind: "closeThread" });
	expect(pageKeyAction(key("Escape"), { ...idle, hasTask: true })).toEqual({
		kind: "closeTask",
	});
	expect(pageKeyAction(key("Escape"), idle)).toBe(null);
	expect(
		pageKeyAction(key("Escape"), { ...idle, hasTask: true, hasTracker: false }),
	).toBe(null);
});

it("page keys: Esc in another text field is left to that field", () => {
	expect(
		pageKeyAction(key("Escape"), { ...idle, typing: true, hasThread: true }),
	).toBe(null);
});

it("overlays claim a plain Esc, so it closes the overlay and not the panel", () => {
	expect(claimsEscape(key("Escape"))).toBe(true);
	expect(claimsEscape(key("Escape", { metaKey: true }))).toBe(false);
	expect(claimsEscape(key("Enter"))).toBe(false);
});

// An open overlay stops Esc in the capture phase (useOverlayEscape), so pageKeyAction never
// sees it; with no overlay open, Esc from a plain focused card still closes the panel.
it("page keys: Esc runs even when a card already handled the key", () => {
	expect(
		pageKeyAction(key("Escape", { defaultPrevented: true }), {
			...idle,
			hasTask: true,
		}),
	).toEqual({
		kind: "closeTask",
	});
});

it("page keys: / focuses the filter box and l/b/a switch the view", () => {
	expect(pageKeyAction(key("/"), idle)).toEqual({ kind: "focusSearch" });
	expect(pageKeyAction(key("l"), idle)).toEqual({ kind: "view", view: "list" });
	expect(pageKeyAction(key("b"), idle)).toEqual({
		kind: "view",
		view: "board",
	});
	expect(pageKeyAction(key("a"), idle)).toEqual({
		kind: "view",
		view: "activity",
	});
	expect(pageKeyAction(key("x"), idle)).toBe(null);
});

it("page keys: typing, the filter box, a missing tracker or a modifier turns the letter keys off", () => {
	expect(
		pageKeyAction(key("/"), { ...idle, onSearch: true, typing: true }),
	).toBe(null);
	expect(pageKeyAction(key("b"), { ...idle, typing: true })).toBe(null);
	expect(pageKeyAction(key("b"), { ...idle, hasTracker: false })).toBe(null);
	expect(pageKeyAction(key("b", { metaKey: true }), idle)).toBe(null);
	expect(
		pageKeyAction(key("Escape", { ctrlKey: true }), { ...idle, hasTask: true }),
	).toBe(null);
});

it("selection keys: off a card the arrows scroll, while j/k and Enter still work", () => {
	expect(selectionKeyAction(key("ArrowDown"), "page", KEYS, "A")).toBe(null);
	expect(selectionKeyAction(key("ArrowUp"), "page", KEYS, "B")).toBe(null);
	expect(selectionKeyAction(key("j"), "page", KEYS, "A")).toEqual({
		kind: "select",
		key: "B",
	});
	expect(selectionKeyAction(key("Enter"), "page", KEYS, "A")).toEqual({
		kind: "open",
		key: "A",
	});
});
