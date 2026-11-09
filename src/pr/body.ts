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
		? "Проверки не настроены."
		: verify
				.map(
					(check) =>
						`- ${check.name}: ${check.ok ? "пройдена" : "не пройдена"}`,
				)
				.join("\n");

// The pull request description: the task, its checks, the AI review summary and the task key.
export const prBody = (input: BodyInput): string =>
	[
		`## Задача ${input.key}`,
		input.description.trim()
			? clip(input.description.trim(), MAX_DESCRIPTION)
			: input.title,
		"## Итог проверок",
		checksText(input.verify),
		"## AI-ревью",
		input.aiReview
			? clip(input.aiReview.trim(), MAX_REVIEW)
			: "AI-ревью не выполнялось или не оставило резюме.",
		input.commits.length > 0
			? `## Коммиты\n${input.commits.map((line) => `- ${line}`).join("\n")}`
			: "",
		`---\nЗадача Gaffer: ${input.key}`,
	]
		.filter((part) => part !== "")
		.join("\n\n");
