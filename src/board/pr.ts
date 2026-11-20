import { z } from "zod";
import { ChecksState, type PrStatus } from "../pr/index.js";
import type { CoreTask } from "./engine-tasks.js";

// The task's pull request as the card and the detail show it (ADR 0042); state is gh's OPEN, MERGED or CLOSED.
// While it is open, the last check of it (ADR 0075): GitHub's checks, the failed ones, draft, mergeability.
export const prView = z
	.object({
		url: z.string(),
		number: z.number(),
		state: z.string().nullable(),
		checks: z.enum(ChecksState).optional(),
		failing: z.array(z.string()).optional(),
		draft: z.boolean().optional(),
		mergeable: z.string().optional(),
	})
	.nullable();

export type PrView = z.infer<typeof prView>;

// The checked fields of an open pull request, from its last status; none for any other.
export const checkedFields = (status: PrStatus | undefined) =>
	status && status.state === "OPEN"
		? {
				checks: status.checks,
				failing: status.failing,
				draft: status.draft,
				mergeable: status.mergeable,
			}
		: {};

export const prOf = (core: CoreTask | undefined, status?: PrStatus): PrView => {
	const { prUrl, prNumber, prState } = core?.data ?? {};

	return prUrl && prNumber
		? {
				url: prUrl,
				number: prNumber,
				state: prState ?? null,
				...(status?.number === prNumber ? checkedFields(status) : {}),
			}
		: null;
};
