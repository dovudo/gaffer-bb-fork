import { cleanText } from "./clean.js";
import type { Tail } from "./types.js";
import type { ChildStream, TailBuffer } from "./types-child.js";

// The bytes each stream of a custom effect keeps.
export const TAIL_BYTES = 8 * 1024;

export const emptyTail = (): TailBuffer => ({
	bytes: new Uint8Array(0),
	truncated: false,
});

// Appends a chunk and keeps the last maxBytes bytes.
export const appendTail = (
	buffer: TailBuffer,
	chunk: Uint8Array,
	maxBytes: number,
): TailBuffer => {
	const joined = new Uint8Array(buffer.bytes.length + chunk.length);

	joined.set(buffer.bytes);
	joined.set(chunk, buffer.bytes.length);

	if (joined.length <= maxBytes) {
		return { bytes: joined, truncated: buffer.truncated };
	}

	return { bytes: joined.slice(joined.length - maxBytes), truncated: true };
};

// Decodes the kept bytes (a split leading character becomes U+FFFD) and cleans the text.
export const finishTail = (buffer: TailBuffer): Tail => ({
	text: cleanText(new TextDecoder().decode(buffer.bytes)),
	truncated: buffer.truncated,
});

// Appends each `data` chunk of the stream to its own buffer; the returned function
// finishes the tail kept so far.
export const captureTail = (
	stream: ChildStream,
	maxBytes: number,
): (() => Tail) => {
	let buffer = emptyTail();

	stream.on("data", (chunk) => {
		if (chunk instanceof Uint8Array) {
			buffer = appendTail(buffer, chunk, maxBytes);
		}
	});

	return () => finishTail(buffer);
};
