import { cliCommand } from "@get-bb/plugin-sdk";
import { createGoal } from "../engine/index.js";
import { readRecord } from "../plan/index.js";
import { engineOf } from "./engine-guard.js";
import { fail, guarded } from "./errors.js";
import { reply } from "./format.js";
import { JSON_OPTION, KEY_HELP, PROJECT_OPTION } from "./options.js";
import { planText } from "./plan-text.js";
import { pickProject, resolveTask } from "./resolve.js";
import { textOf } from "./text.js";
import type { CliDeps } from "./types.js";

const PATH_OPTION = {
	type: "string",
	placeholder: "path",
	description: "Read from this UTF-8 file on the invoking machine",
} as const;

export const planCreate = (deps: CliDeps) =>
	cliCommand({
		summary: "State a goal: a planner builds a task plan for you to review",
		description:
			"Creates a goal (an epic) and starts a planner on a strong model, read only, in the project's repository. When the plan is ready the goal waits in plan_review: read it with `plan-show <key>`, then `action <key> approvePlan` (tasks are created in the backlog), `action <key> approvePlanStart` (and they start by themselves, in dependency order) or `action <key> rewritePlan --comment <text>`.",
		unexpectedPositionalHint: "the goal belongs in --goal or --goal-file.",
		options: {
			project: PROJECT_OPTION,
			goal: {
				type: "string",
				placeholder: "text",
				description: "The goal, in a few sentences",
			},
			"goal-file": { ...PATH_OPTION },
			notes: {
				type: "string",
				placeholder: "text",
				description: "Architecture notes the planner must respect",
			},
			"notes-file": { ...PATH_OPTION },
			title: {
				type: "string",
				description: "Goal title (default: first line)",
			},
			json: JSON_OPTION,
		},
		run: (input, ctx) =>
			guarded(async () => {
				const { options } = input;
				const goal = await textOf(
					deps,
					ctx,
					options.goal,
					options["goal-file"],
				);

				if (goal === undefined || goal.trim() === "") {
					return fail("missing --goal or --goal-file", "missing_required");
				}

				const project = pickProject(deps.store, options.project, ctx);
				const notes = await textOf(
					deps,
					ctx,
					options.notes,
					options["notes-file"],
				);
				const task = await createGoal(engineOf(deps), deps.store, {
					projectId: project.id,
					goal,
					notes,
					title: options.title,
				});

				deps.changed();

				return reply(
					options.json,
					{ key: task.key },
					`Goal ${task.key} is being planned. Follow it with \`bb gaffer-bb plan-show ${task.key}\`.`,
				);
			}),
	});

export const planShow = (deps: CliDeps) =>
	cliCommand({
		summary: "Show a goal's plan: tasks, dependencies, criteria",
		positionals: [{ name: "key", description: KEY_HELP, required: true }],
		options: { json: JSON_OPTION },
		run: (input) =>
			guarded(async () => {
				const task = resolveTask(deps.store, input.positionals.key);
				const record = readRecord(deps.store, task.id);

				if (!record) {
					return fail(`${task.key} is not a goal`, "not_a_goal");
				}

				return reply(
					input.options.json,
					{ plan: record },
					planText(task.key, record),
				);
			}),
	});
