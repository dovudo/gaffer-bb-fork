import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";

const PR = { prUrl: "https://github.com/a/b/pull/4", prNumber: 4 };

describe("pull request on the board (ADR 0042)", () => {
	it("shows the PR link and state on the card and in the detail", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", "building", {
			...PR,
			prState: "OPEN",
		});

		const [row] = await board.handlers.board({ trackerId: board.projectId });
		const detail = await board.handlers.task({ key: task.key });
		const expected = { url: PR.prUrl, number: 4, state: "OPEN" };

		expect(row?.pr).toEqual(expected);
		expect(detail.pr).toEqual(expected);
	});

	it("shows no PR for a task without one", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", "building");

		const [row] = await board.handlers.board({ trackerId: board.projectId });
		const detail = await board.handlers.task({ key: task.key });

		expect(row?.pr).toBeNull();
		expect(detail.pr).toBeNull();
	});

	it("counts tasks waiting in pr_open apart from review", async () => {
		const board = createTestBoard();

		await board.taskIn("a", "pr_open", PR);
		await board.taskIn("b", "pr_open", PR);
		await board.taskIn("c", "review");

		// The stored stage does not follow a custom stage, so pr_open is counted from the core.
		expect(await board.handlers.attention()).toMatchObject({ prOpen: 2 });
	});
});
