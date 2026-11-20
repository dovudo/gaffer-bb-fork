import { z } from "zod";
import type { DigestMark } from "./types.js";

// Plugin KV keys (ADR 0074): when the daily push last went out (or was decided against) and when the owner last
// closed «Сводка», each with the token totals then. They outlive a restart, so a restart sends nothing twice.
export const SENT = "digest:sent";
export const SEEN = "digest:seen";

export type DigestKv = {
	get(key: string): Promise<unknown>;
	set(key: string, value: unknown): Promise<void>;
};

const digestMark = z.object({
	at: z.number(),
	tokens: z.record(z.string(), z.number()),
});

export const readMark = async (kv: DigestKv, key: string) => {
	const read = digestMark.safeParse(await kv.get(key));

	return read.success ? read.data : undefined;
};

// The digest counts from the later of the last push and the owner's last look.
export const sinceMark = async (
	kv: DigestKv,
): Promise<DigestMark | undefined> => {
	const [sent, seen] = await Promise.all([
		readMark(kv, SENT),
		readMark(kv, SEEN),
	]);

	if (!sent || !seen) {
		return sent ?? seen;
	}

	return seen.at > sent.at ? seen : sent;
};
