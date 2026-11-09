import type { VerifyResult } from "../flow/index.js";

export type BodyInput = {
	key: string;
	title: string;
	description: string;
	verify: readonly VerifyResult[];
	// The last comment of the AI reviewer, or null when there is none.
	aiReview: string | null;
	commits: readonly string[];
};

const MAX_DESCRIPTION = 4000;
const MAX_REVIEW = 3000;

const clip = (text: string, limit: number) =>
	text.length > limit ? `${text.slice(0, limit)}...` : text;

const checksText = (verify: readonly VerifyResult[]) =>
	verify.length === 0
		? "No checks configured."
		: verify
				.map((check) => `- ${check.name}: ${check.ok ? "passed" : "failed"}`)
				.join("\n");

// The pull request description: the task, its checks, the AI review summary and the task key.
export const prBody = (input: BodyInput): string =>
	[
		`## Task ${input.key}`,
		input.description.trim()
			? clip(input.description.trim(), MAX_DESCRIPTION)
			: input.title,
		"## Check results",
		checksText(input.verify),
		"## AI review",
		input.aiReview
			? clip(input.aiReview.trim(), MAX_REVIEW)
			: "The AI review did not run or left no summary.",
		input.commits.length > 0
			? `## Commits\n${input.commits.map((line) => `- ${line}`).join("\n")}`
			: "",
		`---\nGaffer task: ${input.key}`,
	]
		.filter((part) => part !== "")
		.join("\n\n");
