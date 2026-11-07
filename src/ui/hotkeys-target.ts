export const CARD_SELECTOR = "[data-card]";

const INTERACTIVE =
	'button,a[href],input,select,textarea,[contenteditable=""],[contenteditable="true"],[role="button"],[role="menu"],[role="dialog"],[role="listbox"]';

const TYPING_TAGS = ["INPUT", "TEXTAREA", "SELECT"];

export interface ElementLike {
	closest(selector: string): ElementLike | null;
}

export interface PageScope<Node> {
	root: { contains(node: Node): boolean } | null;
	body: Node;
	documentElement: Node;
}

export type KeyTarget = "card" | "control" | "page";

const isElementLike = (target: unknown): target is ElementLike =>
	typeof target === "object" &&
	target !== null &&
	"closest" in target &&
	typeof target.closest === "function";

export const targetElement = (target: unknown) =>
	isElementLike(target) ? target : null;

export const isTyping = (target: unknown) =>
	typeof target === "object" &&
	target !== null &&
	(("isContentEditable" in target && target.isContentEditable === true) ||
		("tagName" in target &&
			typeof target.tagName === "string" &&
			TYPING_TAGS.includes(target.tagName)));

export const isInteractiveTarget = (target: ElementLike | null) => {
	if (target === null || target.closest(CARD_SELECTOR) === target) {
		return false;
	}

	return target.closest(INTERACTIVE) !== null;
};

export const keyTarget = (
	target: ElementLike | null,
	typing: boolean,
): KeyTarget => {
	if (typing || isInteractiveTarget(target)) {
		return "control";
	}

	return target !== null && target.closest(CARD_SELECTOR) === target
		? "card"
		: "page";
};

export const inPageScope = <Node>(
	target: Node | null,
	scope: PageScope<Node>,
) => {
	if (scope.root === null || target === null) {
		return false;
	}

	return (
		target === scope.body ||
		target === scope.documentElement ||
		scope.root.contains(target)
	);
};

export const focusFollowsSelection = (
	active: ElementLike | null,
	card: ElementLike | null,
) =>
	card !== null &&
	active !== null &&
	active !== card &&
	active.closest(CARD_SELECTOR) === active;

export const focusAfterClose = (
	shown: string | null,
	routed: string | null,
	focusOnBody: boolean,
) => (shown !== null && routed === null && focusOnBody ? shown : null);
