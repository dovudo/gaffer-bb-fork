import { cliCommand } from "@get-bb/plugin-sdk";
import { readGoal, setGoalBranch } from "../goals/index.js";
import { fail, guarded } from "./errors.js";
import { reply } from "./format.js";
import { JSON_OPTION, KEY_HELP } from "./options.js";
import { resolveTask } from "./resolve.js";
import type { CliDeps } from "./types.js";

// `goal-branch <goal>`: shows the goal's branch; with --branch names it (ADR 0075). Naming an existing branch
// adopts it: the goal's next tasks start from it and merge into it.
export const goalBranchCommand = (deps: CliDeps) =>
	cliCommand({
		summary: "Show or set the branch a goal's tasks start from and merge into",
		description:
			"Without --branch prints the goal's branch. With --branch the goal adopts that branch: an existing one (also one only the remote has) is used as is, a new one is made from the project's base by the next task that starts. Refused while the goal has an open pull request from another branch.",
		positionals: [{ name: "key", description: KEY_HELP, required: true }],
		options: {
			branch: {
				type: "string",
				placeholder: "name",
				description: "The branch, e.g. claude/tra-641-mail-context",
			},
			json: JSON_OPTION,
		},
		run: (input) =>
			guarded(async () => {
				const task = resolveTask(deps.store, input.positionals.key);
				const branch = input.options.branch;

				if (branch !== undefined) {
					const refused = setGoalBranch(
						deps.store,
						task.key,
						branch.trim(),
						Date.now(),
					);

					if (refused) {
						return fail(refused, "goal_branch_refused");
					}

					deps.changed();
				}

				const record = readGoal(deps.store, task.id);
				const shown = record?.branch ?? null;

				return reply(
					input.options.json,
					{ key: task.key, branch: shown, ownerSet: record?.ownerSet ?? false },
					shown
						? `${task.key}: ${shown}${record?.ownerSet ? " (set by you)" : ""}`
						: `${task.key}: no branch of its own (its tasks use the project's base)`,
				);
			}),
	});
