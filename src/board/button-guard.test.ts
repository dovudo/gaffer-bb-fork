import { afterEach, describe, expect, it, vi } from "vitest";
import { versionedBoard } from "../../test/fakes/versioned-board.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import { addVersion, idleTaskIn } from "../../test/fakes/versioned-tasks.js";
import {
	BOUNCE,
	listedOn,
	SEND_BACK,
} from "../../test/fixtures/button-specs.js";
import { NO_TODO_SPEC } from "../../test/fixtures/version-specs.js";
import { labelIn } from "../spec/index.js";
import { boardHandlers } from "./handlers.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

// A task idle in `stage` pinned to `spec`, the board's handlers, and what reached the core or comments.
const taskUnder = async (spec: unknown, stage: string) => {
	current = createVersionedEngine();
	const test = current;
	addVersion(test, spec);
	const { task } = await idleTaskIn(test, stage);
	const call = vi.spyOn(test.fake.core, "call");
	const untouched = () => {
		expect(call).not.toHaveBeenCalled();
		expect(test.store.listComments(task.id)).toEqual([]);
	};

	return {
		handlers: boardHandlers(versionedBoard(test).ports),
		key: task.key,
		untouched,
	};
};

const flowAction = (label: string) =>
	`Gaffer: ${label} is a flow action here; use Flow actions`;

describe("legacy button rpcs under a hidden control", () => {
	it("refuse Release when needs_human lists a redefined stop", async () => {
		const spec = listedOn("needs_human", "stop", SEND_BACK);
		const { handlers, key, untouched } = await taskUnder(spec, "needs_human");

		await expect(handlers.release({ key, version: 1 })).rejects.toThrow(
			flowAction("Send back"),
		);
		untouched();
	});

	it("refuse Request changes before writing its comment", async () => {
		const spec = listedOn("review", "rework", BOUNCE);
		const { handlers, key, untouched } = await taskUnder(spec, "review");

		await expect(
			handlers.requestChanges({ key, comment: "redo it" }),
		).rejects.toThrow(flowAction("Bounce"));
		untouched();
	});

	it("refuse Release where the pinned stage drops stop", async () => {
		const { handlers, key, untouched } = await taskUnder(
			NO_TODO_SPEC,
			"building",
		);

		await expect(handlers.release({ key, version: 1 })).rejects.toThrow(
			`Gaffer: ${labelIn(NO_TODO_SPEC, "stop")} is not allowed in building`,
		);
		untouched();
	});
});
