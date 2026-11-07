const LONE_SURROGATE =
	/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

// Replaces lone surrogates with U+FFFD, so the text survives a JSON round trip.
export const wellFormed = (text: string): string =>
	text.replace(LONE_SURROGATE, "�");

const isDropped = (char: string) =>
	char.charCodeAt(0) < 0x20 && char !== "\n" && char !== "\t";

// CRLF and lone CR become LF; C0 control characters other than LF and TAB are removed
// (an ANSI sequence loses its ESC, its text stays); then wellFormed.
export const cleanText = (text: string): string =>
	wellFormed(
		text
			.replace(/\r\n?/g, "\n")
			.split("")
			.filter((char) => !isDropped(char))
			.join(""),
	);
