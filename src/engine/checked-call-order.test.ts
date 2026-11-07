import { afterEach, describe, expect, it } from "vitest";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import {
	addVersion,
	idleTaskIn,
	liveCore,
} from "../../test/fakes/versioned-tasks.js";
import { V1_SPEC } from "../../test/fixtures/version-specs.js";
import { checkedCall } from "./checked-call.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

describe("checkedCall under the project key", () => {
	it("runs a migration asked for during prepare only after its own call", async () => {
		current = createVersionedEngine();
		const test = current;
		addVersion(test, V1_SPEC);
		const { task } = await idleTaskIn(test, "backlog");
		const events: string[] = [];
		let queued: Promise<void> = Promise.resolve();
		test.fake.hooks.onBeforeCall(() => {
			events.push("call");
		});

		const result = await checkedCall(
			test.engine,
			task.id,
			"triage",
			async () => {
				events.push("prepare");
				queued = test.engine.versions.serialize(test.project.id, async () => {
					events.push("migration");
				});

				return undefined;
			},
		);
		await queued;

		expect(result).toEqual({ ok: true, label: "Triage" });
		expect(events).toEqual(["prepare", "call", "migration"]);
	});

	it("answers stale when the core counter moves during prepare", async () => {
		current = createVersionedEngine();
		const test = current;
		addVersion(test, V1_SPEC);
		const { task, coreTaskId } = await idleTaskIn(test, "backlog");

		const result = await checkedCall(
			test.engine,
			task.id,
			"triage",
			async () => {
				liveCore(test, coreTaskId).counter += 1;

				return undefined;
			},
		);

		expect(result).toEqual({
			ok: false,
			reason: "Gaffer: triage rejected (stale)",
		});
	});
});
