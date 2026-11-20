import type { BacklogItem, Gathered } from "./types.js";
import { REVIEW_TOOL, Verdict } from "./types.js";

// Sent once when the thread stops without a report.
export const NUDGE = `You have not handed over the backlog review. Call ${REVIEW_TOOL} now with one verdict per task.`;

const itemText = (item: BacklogItem) =>
	[
		`### ${item.key}: ${item.title}`,
		`In the backlog for ${item.ageDays} days.${item.labels.length > 0 ? ` Labels: ${item.labels.join(", ")}.` : ""}${item.linear ? ` Linear ${item.linear.identifier}: ${item.linear.stateName}.` : ""}`,
		item.description.trim() || "(no description)",
	].join("\n");

const VERDICTS = [
	`\`${Verdict.Keep}\`: still worth doing as written.`,
	`\`${Verdict.Stale}\`: no longer makes sense (the code, the plan or the need moved on).`,
	`\`${Verdict.Duplicate}\`: repeats another task of this board; give its key in \`duplicateOf\`.`,
	`\`${Verdict.DoneElsewhere}\`: the work already exists in the repository (merged by another task or by hand).`,
	`\`${Verdict.Unclear}\`: you cannot tell what it asks for; the owner should reword or close it.`,
];

// The review agent's seed prompt (ADR 0079). It reads the repository but changes nothing.
export const buildReviewPrompt = (gathered: Gathered): string =>
	[
		`# Review the old backlog of project ${gathered.project.prefix} (${gathered.project.name})`,
		`These tasks have waited in the backlog for more than a week. For each, decide whether it is still worth doing. Read the repository in ${gathered.place.directory} to check whether the work already exists (git log, grep, the files the task names). Read only: do not edit, create or delete files, do not commit, do not run installs or builds. Nothing is closed by you; the owner decides from your report.`,
		`## Verdicts\n\n${VERDICTS.map((line) => `- ${line}`).join("\n")}`,
		`## The report\n\nCall \`${REVIEW_TOOL}\` once with \`verdicts\`: one entry per task below, each with \`key\`, \`verdict\`, \`why\` (for the owner: at most 160 characters of plain Russian, no file paths, code names or ticket ids; a task of this board is named with a few words after its key, like «TP-12 (разбор писем)»), \`evidence\` (for whoever checks: at most 300 characters, technical: commits, files, the other task). Keep \`why\` and \`evidence\` short for a task you keep. If the tool answers with problems, fix them and call it again. When it accepts the report, stop.`,
		`## Tasks\n\n${gathered.items.map(itemText).join("\n\n")}`,
	].join("\n\n");
