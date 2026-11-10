import { anchorBlock, type Contract } from "../contract/index.js";
import { RUNBOOK_LIMIT } from "../settings/schema.js";
import type { Comment, Project, Task } from "../store/index.js";
import { progressRules } from "./autonomy.js";
import { answersText, type Round, roundSection } from "./round.js";

export type SeedInput = {
	task: Task;
	project: Project;
	comments: Comment[];
	presetInstructions: string;
	extraInstructions: string;
	// The autonomy rules of a builder thread (ADR 0045); absent for other threads and autonomy off.
	autonomy?: string;
	// The task's contract (ADR 0050): its anchor opens the prompt as the Definition of done. Absent: no section.
	contract?: Contract;
	// A fresh round of the evaluator loop (ADR 0052): its number and the evaluator's instructions.
	round?: Round;
	// The project's runbook (ADR 0055): how to run and verify it. Absent or empty: no section, the prompt is as before.
	runbook?: string | null;
};

const RECENT_COMMENTS = 5;

const section = (title: string, body: string) => `## ${title}\n\n${body}`;

const formatComments = (comments: Comment[]) =>
	comments.length === 0
		? "None."
		: comments
				.slice(-RECENT_COMMENTS)
				.map(
					(comment) =>
						`### ${comment.authorName} · ${comment.kind} · ${comment.createdAt}\n\n${comment.body}`,
				)
				.join("\n\n");

export const seedPrompt = (input: SeedInput) => {
	const { task } = input;
	const sections = [
		`# ${task.key} · ${task.title}`,
		...(input.contract
			? [
					section("Definition of done", anchorBlock(input.contract)),
					section("Rounds", progressRules(task.key)),
				]
			: []),
		...(input.round
			? [section("This round", roundSection(input.round, input.contract))]
			: []),
		...(answersText(input.round?.answers)
			? [section("Answers from the owner", answersText(input.round?.answers))]
			: []),
		section(
			"Description",
			task.description.trim() || "No description provided.",
		),
		section("Project context", `- Name: ${input.project.name}`),
		...(input.runbook?.trim()
			? [
					section(
						"Project runbook",
						input.runbook.trim().slice(0, RUNBOOK_LIMIT),
					),
				]
			: []),
		section("Recent comments", formatComments(input.comments)),
		section(
			"Report-back contract",
			`You are working on task ${task.key}. Comment substantive updates with: bb gaffer-bb comment ${task.key} --body "...". Do not change the task status: Gaffer verifies and merges when you stop. Your thread is already attached to the task.`,
		),
	];

	if (input.autonomy) {
		sections.push(section("Autonomy", input.autonomy));
	}

	if (input.presetInstructions.trim()) {
		sections.push(
			section("Preset instructions", input.presetInstructions.trim()),
		);
	}

	if (input.extraInstructions.trim()) {
		sections.push(
			section("Additional instructions", input.extraInstructions.trim()),
		);
	}

	return `${sections.join("\n\n")}\n`;
};
