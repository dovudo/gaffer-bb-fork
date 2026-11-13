// A comment longer than this many characters or lines is shown cut, with "Show all".
export const LONG_CHARS = 700;
export const LONG_LINES = 12;

export const isLongText = (text: string): boolean =>
	text.length > LONG_CHARS || text.split("\n").length > LONG_LINES;
