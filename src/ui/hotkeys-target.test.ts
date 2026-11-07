import { expect, it } from "vitest";
import { selectionKeyAction } from "./hotkeys-keys.js";
import {
	CARD_SELECTOR,
	type ElementLike,
	focusAfterClose,
	focusFollowsSelection,
	inPageScope,
	isInteractiveTarget,
	isTyping,
	keyTarget,
	targetElement,
} from "./hotkeys-target.js";

const key = (name: string) => ({
	key: name,
	metaKey: false,
	ctrlKey: false,
	altKey: false,
	defaultPrevented: false,
});
const KEYS = ["A", "B", "C"];

/** A fake element: the selectors it matches itself, and its parent. */
function el(matches: string[], parent: ElementLike | null = null): ElementLike {
	const self: ElementLike = {
		closest(selector) {
			const wanted = selector.split(",").map((part) => part.trim());
			return wanted.some((part) => matches.includes(part))
				? self
				: (parent?.closest(selector) ?? null);
		},
	};
	return self;
}

const page = el([]);
const card = el([CARD_SELECTOR, '[role="button"]'], page);
const button = el(["button"], card);

it("target rule: a selection card is not a control, though it is a role=button", () => {
	expect(isInteractiveTarget(card)).toBe(false);
	expect(isInteractiveTarget(page)).toBe(false);
	expect(isInteractiveTarget(null)).toBe(false);
});

it("target rule: buttons, links, fields and anything inside a menu or dialog keep their keys", () => {
	expect(isInteractiveTarget(button)).toBe(true);
	expect(isInteractiveTarget(el(["a[href]"], page))).toBe(true);
	expect(isInteractiveTarget(el(['[contenteditable="true"]'], page))).toBe(
		true,
	);
	expect(isInteractiveTarget(el([], el(['[role="dialog"]'], page)))).toBe(true);
	expect(isInteractiveTarget(el([], el(['[role="menu"]'], page)))).toBe(true);
});

it("key target: a card, a control (a button in the card too, or a text field), or the page", () => {
	expect(keyTarget(card, false)).toBe("card");
	expect(keyTarget(button, false)).toBe("control");
	expect(keyTarget(page, true)).toBe("control");
	expect(keyTarget(page, false)).toBe("page");
	expect(keyTarget(null, false)).toBe("page");
});

it("selection keys: Enter and the arrows on a focused button are left to the button", () => {
	const target = keyTarget(button, false);
	expect(selectionKeyAction(key("Enter"), target, KEYS, "B")).toBe(null);
	expect(selectionKeyAction(key("ArrowDown"), target, KEYS, "B")).toBe(null);
	expect(selectionKeyAction(key("j"), target, KEYS, "B")).toBe(null);
	expect(
		selectionKeyAction(key("Enter"), keyTarget(card, false), KEYS, "B"),
	).toEqual({ kind: "open", key: "B" });
});

it("roving focus: a card that becomes the selection takes focus only from another card", () => {
	const other = el([CARD_SELECTOR, '[role="button"]'], page);
	expect(focusFollowsSelection(other, card)).toBe(true);
	expect(focusFollowsSelection(card, card)).toBe(false);
	expect(focusFollowsSelection(button, card)).toBe(false);
	expect(focusFollowsSelection(page, card)).toBe(false);
	expect(focusFollowsSelection(null, card)).toBe(false);
	expect(focusFollowsSelection(other, null)).toBe(false);
});

it("focus after close: the closed task's card takes focus only when focus fell to the body", () => {
	expect(focusAfterClose("BBP-1", null, true)).toBe("BBP-1");
	expect(focusAfterClose("BBP-1", null, false)).toBe(null);
	expect(focusAfterClose("BBP-1", "BBP-2", true)).toBe(null);
	expect(focusAfterClose(null, null, true)).toBe(null);
});

it("page scope: keys inside the page root or on the body are the page's; keys in bb's own UI are not", () => {
	const inside = {};
	const outside = {};
	const body = {};
	const documentElement = {};
	const scope = {
		root: { contains: (node: object) => node === inside },
		body,
		documentElement,
	};
	expect(inPageScope(inside, scope)).toBe(true);
	expect(inPageScope(body, scope)).toBe(true);
	expect(inPageScope(documentElement, scope)).toBe(true);
	expect(inPageScope(outside, scope)).toBe(false);
	expect(inPageScope(null, scope)).toBe(false);
	expect(inPageScope(body, { ...scope, root: null })).toBe(false);
});

it("isTyping is true for fields and editable elements only", () => {
	expect(isTyping({ tagName: "INPUT" })).toBe(true);
	expect(isTyping({ tagName: "TEXTAREA" })).toBe(true);
	expect(isTyping({ tagName: "DIV", isContentEditable: true })).toBe(true);
	expect(isTyping({ tagName: "DIV", isContentEditable: false })).toBe(false);
	expect(isTyping(null)).toBe(false);
});

it("targetElement keeps elements and drops window-like targets", () => {
	const element = { closest: () => null };
	expect(targetElement(element)).toBe(element);
	expect(targetElement({})).toBe(null);
	expect(targetElement(null)).toBe(null);
});
