// The full-text tooltip of a clamped line (app/shared/tooltip): when the line is cut, and where the bubble goes.

export const TOOLTIP_DELAY_MS = 300;
export const TOOLTIP_MAX_WIDTH = 420;
// The bubble keeps this far from the viewport's edges and this far from its line.
const EDGE = 8;
const GAP = 6;

export type Box = { width: number; height: number };
export type Rect = { top: number; left: number; bottom: number };

// What a laid-out element reports about its own overflow.
export type Overflow = {
	scrollWidth: number;
	clientWidth: number;
	scrollHeight: number;
	clientHeight: number;
};

const flat = (text: string) => text.replace(/\s+/g, " ").trim();

// Cut in code (the shown text is shorter than the full one) or by CSS (truncate, line-clamp: the content
// overflows its box). A pixel of rounding is not a cut.
export const isClamped = (
	overflow: Overflow | null,
	shown: string,
	full?: string,
): boolean =>
	(full !== undefined && flat(full) !== flat(shown)) ||
	(overflow !== null &&
		(overflow.scrollHeight > overflow.clientHeight + 1 ||
			overflow.scrollWidth > overflow.clientWidth + 1));

const clamp = (value: number, low: number, high: number) =>
	Math.max(low, Math.min(value, Math.max(low, high)));

// Below the line when it fits, else above when that fits, else whichever side has more room; always inside
// the viewport, left-aligned with the line where it can be.
export const tooltipPlace = (
	anchor: Rect,
	tip: Box,
	viewport: Box,
): { side: "below" | "above"; top: number; left: number } => {
	const below = anchor.bottom + GAP;
	const above = anchor.top - GAP - tip.height;
	const fitsBelow = below + tip.height <= viewport.height - EDGE;
	const roomBelow = viewport.height - anchor.bottom;
	const side =
		fitsBelow || (above < EDGE && roomBelow >= anchor.top) ? "below" : "above";
	const top = side === "below" ? below : above;

	return {
		side,
		top: clamp(top, EDGE, viewport.height - tip.height - EDGE),
		left: clamp(anchor.left, EDGE, viewport.width - tip.width - EDGE),
	};
};
