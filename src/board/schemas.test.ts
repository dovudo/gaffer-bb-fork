import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { StageName } from "../flow/index.js";
import { taskDetail, writeResult } from "./schema-detail.js";
import { boardRow } from "./schema-row.js";
import { taskSteps } from "./schema-stubs.js";

// The handlers' output must satisfy the contract the UI is written against.
describe("handler output against the contract schemas", () => {
	it("board rows, detail, write results and steps parse", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Review, {
			review: {
				reviewedSha: "abc",
				commits: [],
				diffStat: "",
				verify: [],
			},
			branch: "abc-1",
		});

		for (const row of await board.handlers.board({
			trackerId: board.projectId,
		})) {
			expect(boardRow.parse(row)).toEqual(row);
		}

		const detail = await board.handlers.task({ key: task.key });

		expect(taskDetail.parse(detail)).toEqual(detail);

		const written = await board.handlers.edit({
			key: task.key,
			version: 1,
			description: "d",
		});

		expect(writeResult.parse(written).ok).toBe(true);
		expect(
			taskSteps.parse(board.handlers.steps({ key: task.key })),
		).toHaveLength(3);
	});
});
