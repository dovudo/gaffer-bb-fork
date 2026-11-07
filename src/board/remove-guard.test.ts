import { afterEach, describe, expect, it } from "vitest";
import { versionedBoard } from "../../test/fakes/versioned-board.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import { addVersion, idleTaskIn } from "../../test/fakes/versioned-tasks.js";
import {
	BACKLOG_WORK_SPEC,
	LABEL_SPEC,
	SECURITY_SPEC,
	SOFT_CANCEL_SPEC,
} from "../../test/fixtures/version-specs.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { Stage } from "../store/index.js";
import { deletionRefusal } from "./remove-guard.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

// The refusal for a task of `spec` sitting idle in `stage`, with no threads.
const refusalIn = async (spec: unknown, stage: string) => {
	current = createVersionedEngine();
	const { ports } = versionedBoard(current);
	addVersion(current, spec);
	const { task, coreTaskId } = await idleTaskIn(current, stage);
	const core = await current.fake.core.getTask(coreTaskId);

	return deletionRefusal(ports, task, core, "ABC-1");
};

describe("deletionRefusal", () => {
	it("passes a stored KANBAN copy and LABEL in every store stage", async () => {
		for (const spec of [KANBAN_SPEC, LABEL_SPEC]) {
			for (const stage of Object.values(Stage)) {
				expect(await refusalIn(spec, stage)).toBeUndefined();
				current?.reset();
			}
		}
	});

	it("refuses a pinned stage whose onEnter or cancel differs from the built-in", async () => {
		const changed = (stage: string) =>
			`Gaffer: ABC-1 is in stage ${stage}, whose rules flow version 1 changes; deletion does not handle that yet; cancel it first`;

		expect(await refusalIn(BACKLOG_WORK_SPEC, "backlog")).toBe(
			changed("backlog"),
		);
		current?.reset();
		expect(await refusalIn(SOFT_CANCEL_SPEC, "building")).toBe(
			changed("building"),
		);
	});

	it("refuses a stage outside the store's stages", async () => {
		expect(await refusalIn(SECURITY_SPEC, "security")).toBe(
			"Gaffer: ABC-1 is in stage security, which deletion does not handle yet; cancel it first",
		);
	});
});
