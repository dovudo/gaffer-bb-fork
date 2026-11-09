import { z } from "zod";
import type { CoreTask } from "./engine-tasks.js";

// The task's pull request as the card and the detail show it (ADR 0042); state is gh's OPEN, MERGED or CLOSED.
export const prView = z
	.object({
		url: z.string(),
		number: z.number(),
		state: z.string().nullable(),
	})
	.nullable();

export type PrView = z.infer<typeof prView>;

export const prOf = (core: CoreTask | undefined): PrView => {
	const { prUrl, prNumber, prState } = core?.data ?? {};

	return prUrl && prNumber
		? { url: prUrl, number: prNumber, state: prState ?? null }
		: null;
};
