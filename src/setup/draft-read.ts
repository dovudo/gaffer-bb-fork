import type { ReplyJson } from "./types.js";

const JSON_BLOCK = /```json[^\S\n]*\n([\s\S]*?)```/g;

// The last fenced json block, parsed. Reasons: `no json block in the reply`, `invalid JSON: <message>`.
export const replyJson = (output: string): ReplyJson => {
	const body = [...output.matchAll(JSON_BLOCK)].at(-1)?.[1];

	if (body === undefined) {
		return { reason: "no json block in the reply" };
	}

	try {
		return { json: JSON.parse(body) };
	} catch (error) {
		return {
			reason: `invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
		};
	}
};
