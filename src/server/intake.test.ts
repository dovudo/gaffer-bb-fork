import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { briefInput, questionInput } from "../intake/fixtures.js";
import { BriefSize, IntakeStatus } from "../intake/index.js";
import { Stage } from "../store/index.js";
import { intakeWiring } from "./intake.js";

type Tool = {
	name: string;
	parameters: { type?: string; $schema?: string; properties?: object };
	execute: (
		params: unknown,
		context: { threadId: string },
	) =>
		| Promise<{ content: { text: string }[]; isError: boolean }>
		| { content: { text: string }[]; isError: boolean };
};

// A bb with only what the wiring may use: a second `configure` would throw here, like it does in bb.
const wired = () => {
	const tools: Tool[] = [];
	const deleted: string[] = [];
	const defined: string[] = [];
	const board = createTestBoard();
	const project = board.store.createProject({
		prefix: "XYZ",
		name: "Linked",
		bbProjectId: "bb-1",
	});
	const bb = {
		settings: {
			define: (fields: object) => {
				defined.push(...Object.keys(fields));

				return {
					get: async () => ({ intakeModels: "claude-code/claude-opus-5-5" }),
				};
			},
		},
		agents: {
			registerTool: (tool: Tool) => {
				tools.push(tool);
			},
		},
		sdk: {
			threads: {
				delete: async (args: { threadId: string }) => {
					deleted.push(args.threadId);
				},
			},
		},
		log: { warn: () => {} },
	} as unknown as BbPluginApi;

	board.store.updateSettings(project.id, { worktreeRoot: "/wt" });

	const service = intakeWiring(
		bb,
		board.store,
		board.threads.threads,
		board.ports,
	);
	const tool = (name: string) => {
		const found = tools.find((item) => item.name === name);

		if (!found) {
			throw new Error(`no tool ${name}`);
		}

		return found;
	};

	return { board, project, service, tool, tools, deleted, defined };
};

describe("intakeWiring", () => {
	it("defines the model setting and registers exactly the two interview tools", () => {
		const { tools, defined } = wired();

		expect(defined).toEqual(["intakeModels"]);
		expect(tools.map((tool) => tool.name)).toEqual([
			"gaffer_intake_ask",
			"gaffer_intake_propose",
		]);
	});

	it("advertises plain JSON schemas, so bb passes the call through and the handler lists every problem", () => {
		const { tools } = wired();

		for (const tool of tools) {
			expect(tool.parameters.type).toBe("object");
			expect(tool.parameters).not.toHaveProperty("$schema");
		}

		expect(
			Object.keys(
				wired().tool("gaffer_intake_propose").parameters.properties ?? {},
			),
		).toEqual(
			expect.arrayContaining([
				"title",
				"description",
				"size",
				"flow",
				"contract",
				"proposedCriteria",
			]),
		);
	});

	it("answers the own thread's calls and refuses any other thread, with the window told to refresh", async () => {
		const { board, project, service, tool } = wired();
		const { id } = await service.start({
			tracker: project.id,
			text: "Send a report",
		});

		await service.idle();

		const before = board.published.length;
		const wrong = await tool("gaffer_intake_ask").execute(questionInput(), {
			threadId: "thr_other",
		});

		expect(wrong).toMatchObject({ isError: true });
		expect(wrong.content[0]?.text).toBe(
			"this thread is not an intake interview",
		);
		expect(board.published).toHaveLength(before);

		const asked = await tool("gaffer_intake_ask").execute(questionInput(), {
			threadId: "thread-1",
		});

		expect(asked.isError).toBe(false);
		expect(asked.content[0]?.text).toContain("End your turn");

		const refused = await tool("gaffer_intake_propose").execute(
			{ ...briefInput(), title: "" },
			{ threadId: "thread-1" },
		);

		expect(refused).toMatchObject({ isError: true });
		expect(refused.content[0]?.text).toContain("title:");

		const accepted = await tool("gaffer_intake_propose").execute(briefInput(), {
			threadId: "thread-1",
		});

		expect(accepted.isError).toBe(false);
		expect((await service.state(id)).status).toBe(IntakeStatus.Proposed);
		expect(board.published.length).toBeGreaterThan(before);
	});

	it("approves into the backlog through the board's own creation, starting nothing", async () => {
		const { board, project, service, tool } = wired();
		const { id } = await service.start({
			tracker: project.id,
			text: "Send a report",
		});

		await service.idle();
		await tool("gaffer_intake_propose").execute(briefInput(), {
			threadId: "thread-1",
		});

		const { key } = await service.approve(id, briefInput());
		const task = board.store.getTaskByKey(key);

		expect(task?.stage).toBe(Stage.Backlog);
		expect(board.threads.spawned).toHaveLength(1);
		expect(task && board.store.getContractData(task.id)).toBeDefined();
	});

	it("sends a goal down the planner path, which refuses a project whose flow cannot plan", async () => {
		const { board, project, service, tool } = wired();
		const { id } = await service.start({
			tracker: project.id,
			text: "Big thing",
		});

		await service.idle();
		await tool("gaffer_intake_propose").execute(
			{ ...briefInput(), size: BriefSize.Goal },
			{ threadId: "thread-1" },
		);

		await expect(
			service.approve(id, { ...briefInput(), size: BriefSize.Goal }),
		).rejects.toThrow("has no planning");
		expect((await service.state(id)).status).toBe(IntakeStatus.Proposed);
		expect(
			board.store.listTasks().filter((task) => task.projectId === project.id),
		).toHaveLength(0);
	});

	it("deletes the thread in bb on a discard", async () => {
		const { project, service, deleted } = wired();
		const { id } = await service.start({ tracker: project.id, text: "x" });

		await service.idle();
		await service.discard(id);

		expect(deleted).toEqual(["thread-1"]);
	});
});
