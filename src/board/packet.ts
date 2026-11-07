import type { Review } from "../flow/index.js";

export const markdownOf = (review: Review) => {
	const checks = review.verify.map(
		(result) => `- ${result.ok ? "pass" : "FAIL"} ${result.name}`,
	);
	const markdown = [
		"**Commits**",
		...review.commits.map((line) => `- ${line}`),
		"",
		"**Checks**",
		...checks,
		"",
		"```",
		review.diffStat,
		"```",
	].join("\n");

	return markdown;
};
