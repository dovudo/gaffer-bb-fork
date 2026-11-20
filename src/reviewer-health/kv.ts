import { z } from "zod";
import type { ReviewerDown } from "./types.js";

export type ReviewerKv = {
	get(key: string): Promise<unknown>;
	set(key: string, value: unknown): Promise<void>;
};

// The plugin KV key that holds every reviewer recorded as down.
export const KV_KEY = "reviewers-down";

const place = z.object({ bbProjectId: z.string(), path: z.string() });

const down = z.object({
	provider: z.string(),
	model: z.string(),
	machine: z.string().nullable(),
	error: z.string(),
	firstAt: z.number(),
	lastAt: z.number(),
	count: z.number(),
	place: place.nullable(),
	pushed: z.object({ down: z.boolean(), day: z.boolean() }),
});

// An unreadable value reads as nobody down: the next failure records it again.
export const readDown = async (kv: ReviewerKv): Promise<ReviewerDown[]> => {
	const parsed = z.array(down).safeParse(await kv.get(KV_KEY));

	return parsed.success ? parsed.data : [];
};

// Read-modify-write one after another, so two reviews failing at once both count.
export const serialUpdate = (kv: ReviewerKv) => {
	let chain: Promise<unknown> = Promise.resolve();

	return <Value>(
		change: (list: ReviewerDown[]) => { list: ReviewerDown[]; value: Value },
	): Promise<Value> => {
		const next = chain.then(async () => {
			const { list, value } = change(await readDown(kv));

			await kv.set(KV_KEY, list);

			return value;
		});

		chain = next.catch(() => {});

		return next;
	};
};
