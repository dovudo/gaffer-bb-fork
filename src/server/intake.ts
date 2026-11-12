import { randomUUID } from "node:crypto";
import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";
import { projectCapabilities } from "../board/capabilities.js";
import { createTask } from "../board/create.js";
import { planHandlers } from "../board/plan-handlers.js";
import type { BoardPorts } from "../board/types.js";
import {
	askQuestion,
	brief,
	INTAKE_ASK_TOOL,
	INTAKE_PROPOSE_TOOL,
	INTAKE_SETTINGS,
	type IntakeService,
	intakeModels,
	intakeService,
	proposeBrief,
	question,
} from "../intake/index.js";
import type { Store } from "../store/index.js";
import type { Threads } from "../threads/index.js";

const text = (body: string, isError = false) => ({
	content: [{ type: "text" as const, text: body }],
	isError,
});

// The model sees the schema; the handler checks the input itself (src/intake/tools.ts), so a bad call is
// answered with every problem listed instead of bb's first schema error.
const advertised = (schema: z.ZodType): Record<string, unknown> => {
	const { $schema: _dropped, ...rest } = z.toJSONSchema(schema, {
		io: "input",
	});

	return rest;
};

// The interview of the New task window over bb (ADR 0051): its model setting, its two tools, and the service the
// window talks to. The tools are registered for the plugin and granted per thread by the plugin's one agent
// configuration (agent-config.ts) to threads whose metadata says they are interviewers; the handlers still
// refuse any thread that is not a live session's own.
export const intakeWiring = (
	bb: BbPluginApi,
	store: Store,
	threads: Threads,
	board: BoardPorts,
): IntakeService => {
	const settings = bb.settings.define(INTAKE_SETTINGS);
	const service = intakeService({
		store,
		threads,
		removeThread: async (threadId) => {
			await bb.sdk.threads.delete({ threadId, childThreadsConfirmed: false });
		},
		gitFor: (projectId) => board.gitFor?.(projectId) ?? board.git,
		sourcePath: board.sourcePath,
		models: async () => intakeModels((await settings.get()).intakeModels),
		createTask: async (input) => {
			const detail = await createTask(board, { ...input, status: "backlog" });
			const task = store.getTaskByKey(detail.task.key);

			if (!task) {
				throw new Error(`task ${detail.task.key} not found after create`);
			}

			return { id: task.id, key: task.key };
		},
		createGoal: (input) => planHandlers(board).planCreate(input),
		capabilities: (projectId) => projectCapabilities(board, projectId),
		changed: board.changed,
		warn: (message) => bb.log.warn(message),
		newId: () => randomUUID().replaceAll("-", "").slice(0, 12),
	});

	bb.agents.registerTool({
		name: INTAKE_ASK_TOOL,
		description:
			"Ask the person ONE question with 2 to 4 options, the recommended option first, each with a one-line consequence. The window shows it as buttons; the answer arrives as your next message.",
		instructions: `Use ${INTAKE_ASK_TOOL} for every question to the person; chat text is not shown as a question. After it returns, end your turn.`,
		parameters: advertised(question),
		execute: (params, context) => {
			const result = askQuestion(store, context.threadId, params);

			if (!result.ok) {
				return text(result.error, true);
			}

			board.changed();

			return text(
				"Question shown to the person. End your turn; the answer arrives as the next message.",
			);
		},
	});
	bb.agents.registerTool({
		name: INTAKE_PROPOSE_TOOL,
		description:
			"Hand over the brief: title, description, size, flow and the contract (goal, criteria with how each is checked, gates, assumptions, out of scope). It is checked at once; if it is refused, the answer lists everything to fix.",
		instructions: `Use ${INTAKE_PROPOSE_TOOL} exactly once to hand over the brief; chat text is not read. After it is accepted, stop.`,
		parameters: advertised(brief),
		execute: (params, context) => {
			const result = proposeBrief(store, context.threadId, params);

			if (!result.ok) {
				return text(result.error, true);
			}

			board.changed();

			return text(
				"Brief accepted. The person reviews it now; stop. If they ask for changes you will get a new message.",
			);
		},
	});

	return service;
};
