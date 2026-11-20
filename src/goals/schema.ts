import { z } from "zod";

// What Gaffer remembers about a goal's branch between passes (JSON in goal_branches.state).
export const goalState = z.object({
	// The repository the goal's branch lives in, recorded by the first task that started from it.
	repoPath: z.string().nullable().default(null),
	// The goal's pull request once one was found or opened.
	pr: z
		.object({ number: z.number().int(), url: z.string() })
		.nullable()
		.default(null),
	// The finished tasks (keys and outcomes) last published: the branch pushed and the body written for them.
	syncedPrint: z.string().nullable().default(null),
	// The same print when publishing failed: not tried again until another task finishes or a person retries.
	failedPrint: z.string().nullable().default(null),
	// Why the last publish failed, in words, for the goal's card; null when it worked.
	note: z.string().nullable().default(null),
	// The pull request was seen closed unmerged and the goal said so once.
	closedNoted: z.boolean().default(false),
});
