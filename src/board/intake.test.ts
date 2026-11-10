import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { intakeWorld } from "../../test/fakes/intake-world.js";
import { briefInput, questionInput } from "../intake/fixtures.js";
import { intakeService } from "../intake/index.js";
import { askQuestion, proposeBrief } from "../intake/tools.js";
import { Stage } from "../store/index.js";
import { PICK_PROJECT } from "./all-tracker.js";
import { intakeContract } from "./contract-intake.js";
import { createTask } from "./create.js";

// The board handlers over the interview service, with the board's own task creation behind it.
const wired = () => {
	const board = createTestBoard();
	const world = intakeWorld({ store: board.store });

	const project = board.store.createProject({
		prefix: "XYZ",
		name: "Linked",
		bbProjectId: "bb-1",
	});

	board.store.updateSettings(project.id, { worktreeRoot: "/wt" });

	const service = intakeService({
		...world.deps,
		createTask: async (input) => {
			const detail = await createTask(board.ports, {
				...input,
				status: "backlog",
			});
			const task = board.store.getTaskByKey(detail.task.key);

			if (!task) {
				throw new Error("task missing");
			}

			return { id: task.id, key: task.key };
		},
		changed: board.ports.changed,
	});

	board.ports.intake = service;

	return { board, world, service, projectId: project.id };
};

describe("the interview over the board RPCs", () => {
	it("refuses the interview when the service is absent", async () => {
		const board = createTestBoard();

		await expect(board.handlers.intakeState({ id: "int_x" })).rejects.toThrow(
			"unavailable",
		);
	});

	it("refuses the virtual all-projects tracker", async () => {
		const { board } = wired();

		expect(() =>
			board.handlers.intakeStart({ tracker: "all", text: "do it" }),
		).toThrow(PICK_PROJECT);
	});

	it("runs start, question, answer, brief and approval and creates one backlog task", async () => {
		const { board, world, service, projectId } = wired();
		const { id } = await board.handlers.intakeStart({
			tracker: projectId,
			text: "Send a daily report",
		});

		await service.idle();
		askQuestion(world.store, "thread-1", questionInput());
		world.fake.infos.set("thread-1", { status: "idle", deleted: false });

		const asked = await board.handlers.intakeState({ id });

		expect(intakeContract.intakeState.output.parse(asked)).toEqual(asked);
		expect(asked.waiting).toBe(true);

		await board.handlers.intakeAnswer({ id, text: "Slack channel" });
		proposeBrief(world.store, "thread-1", briefInput());

		const proposed = await board.handlers.intakeState({ id });

		expect(intakeContract.intakeState.output.parse(proposed)).toEqual(proposed);
		expect(proposed.status).toBe("proposed");

		const approved = await board.handlers.intakeApprove({
			id,
			brief: proposed.brief ?? briefInput(),
		});
		const task = board.store.getTaskByKey(approved.key);

		expect(task?.stage).toBe(Stage.Backlog);
		expect(
			board.store.listTasks().filter((item) => item.projectId === projectId),
		).toHaveLength(1);
		expect(board.published.length).toBeGreaterThan(0);
		await expect(board.handlers.intakeDiscard({ id })).rejects.toThrow(
			"approved",
		);
	});
});

describe("accepting the brief's runbook over the board RPC", () => {
	const approveWith = async (acceptRunbook: boolean | undefined) => {
		const { board, world, service, projectId } = wired();
		const { id } = await board.handlers.intakeStart({
			tracker: projectId,
			text: "Send a daily report",
		});

		await service.idle();
		proposeBrief(world.store, "thread-1", briefInput());

		const brief = {
			...briefInput(),
			contract: { ...briefInput().contract, runbook: "Logs: /var/log/app" },
		};
		const { key } = await board.handlers.intakeApprove({
			id,
			brief,
			...(acceptRunbook === undefined ? {} : { acceptRunbook }),
		});

		return { runbook: board.store.getSettings(projectId).runbook, key };
	};

	it("appends it when acceptRunbook is true", async () => {
		const { runbook, key } = await approveWith(true);

		expect(runbook).toMatch(
			new RegExp(
				`^## Added by interview ${key} \\d{4}-\\d{2}-\\d{2}\\n\\nLogs: /var/log/app$`,
			),
		);
	});

	it("leaves the project runbook alone when it is false or absent", async () => {
		expect((await approveWith(false)).runbook).toBeNull();
		expect((await approveWith(undefined)).runbook).toBeNull();
	});
});

describe("the interview RPC inputs", () => {
	it("accept only known fields and a brief without evaluator fields", () => {
		const start = intakeContract.intakeStart.input;
		const approve = intakeContract.intakeApprove.input;

		expect(start.safeParse({ tracker: "p", text: "x" }).success).toBe(true);
		expect(start.safeParse({ tracker: "p", text: "x", extra: 1 }).success).toBe(
			false,
		);
		expect(start.safeParse({ tracker: "p", text: " " }).success).toBe(false);
		expect(approve.safeParse({ id: "i", brief: briefInput() }).success).toBe(
			true,
		);
		expect(
			approve.safeParse({ id: "i", brief: briefInput(), acceptRunbook: true })
				.success,
		).toBe(true);
		expect(
			approve.safeParse({ id: "i", brief: briefInput(), acceptRunbook: "yes" })
				.success,
		).toBe(false);

		const marked = briefInput().contract.criteria.map((item) => ({
			...item,
			status: "passed",
		}));

		expect(
			approve.safeParse({
				id: "i",
				brief: {
					...briefInput(),
					contract: { ...briefInput().contract, criteria: marked },
				},
			}).success,
		).toBe(false);
	});
});
