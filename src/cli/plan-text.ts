import type { PlanRecord } from "../plan/index.js";

// A plan as plain text: status line, summary, then the tasks with what they wait for.
export const planText = (key: string, record: PlanRecord): string => {
	const lines = [
		`${key}: ${record.status}, round ${record.round}${record.model ? `, ${record.model.provider}/${record.model.model}` : ""}`,
	];

	if (record.error) {
		lines.push(`Problem: ${record.error}`);
	}

	if (record.feedback) {
		lines.push(`Sent back with: ${record.feedback}`);
	}

	if (!record.draft) {
		lines.push("No plan yet.");

		return lines.join("\n");
	}

	lines.push("", record.draft.summary, "");

	for (const task of record.draft.tasks) {
		const waits =
			task.dependsOn.length > 0 ? ` (after ${task.dependsOn.join(", ")})` : "";

		lines.push(`- ${task.ref}: ${task.title}${waits} [${task.flow}]`);

		for (const line of task.acceptance) {
			lines.push(`    * ${line}`);
		}
	}

	return lines.join("\n");
};
