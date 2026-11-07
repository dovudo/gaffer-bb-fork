import { afterEach, describe, expect, it } from "vitest";
import { rawData } from "../../test/fakes/raw-data.js";
import { versionedBoard } from "../../test/fakes/versioned-board.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import {
	addVersion,
	idleTaskIn,
	liveCore,
} from "../../test/fakes/versioned-tasks.js";
import { NO_TODO_SPEC } from "../../test/fixtures/version-specs.js";
import { EffectName } from "../flow/index.js";
import { allowedEffect } from "./guard.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

describe("allowedEffect under versions", () => {
	it("picks the first effect the pinned stage allows", async () => {
		current = createVersionedEngine();
		const { ports } = versionedBoard(current);
		const plain = await idleTaskIn(current, "building");
		addVersion(current, NO_TODO_SPEC);
		const pinned = await idleTaskIn(current, "building");
		const release = [EffectName.Stop, EffectName.Backlog];

		expect(await allowedEffect(ports, plain.task, release)).toEqual({
			effect: "stop",
			label: "Stop",
			tone: "secondary",
		});
		expect((await allowedEffect(ports, pinned.task, release)).effect).toBe(
			"backlog",
		);
	});

	it("throws the reason of a malformed pin", async () => {
		current = createVersionedEngine();
		const { ports } = versionedBoard(current);
		const { task, coreTaskId } = await idleTaskIn(current, "backlog");
		liveCore(current, coreTaskId).data = rawData({
			taskId: task.id,
			flowVersionId: "x",
		});

		await expect(allowedEffect(ports, task, [EffectName.Plan])).rejects.toThrow(
			`Gaffer: task ${task.id} has a malformed flow version pin`,
		);
	});
});
