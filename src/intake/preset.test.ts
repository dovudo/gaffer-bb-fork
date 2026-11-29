import { describe, expect, it } from "vitest";
import { intakeWorld } from "../../test/fakes/intake-world.js";
import { briefInput } from "./fixtures.js";
import { proposeBrief } from "./tools.js";

const TEXT = "Send a daily report to the team";

const withPreset = () => {
	const w = intakeWorld();

	w.store.savePreset({
		name: "haiku-builder",
		providerId: "claude-code",
		modelId: "claude-haiku-5-5",
		reasoningLevel: "low",
		permissionMode: "auto",
		environmentKind: "unmanaged",
		instructions: "",
	});

	return w;
};

// The task's own preset chosen in the New task window (ADR 0090) survives the interview.
describe("the task's own preset through the interview", () => {
	it("creates the approved task on the preset the interview was started with", async () => {
		const w = withPreset();
		const { id } = await w.service.start({
			tracker: w.project.id,
			text: TEXT,
			preset: "haiku-builder",
		});

		await w.service.idle();
		expect(w.store.getIntakeSession(id)?.presetOverride).toBe("haiku-builder");
		expect((await w.service.state(id)).preset).toBe("haiku-builder");
		expect(proposeBrief(w.store, "thread-1", briefInput()).ok).toBe(true);

		const { key } = await w.service.approve(id, briefInput());
		const task = w.store.getTaskByKey(key);

		expect(w.tasks).toMatchObject([{ preset: "haiku-builder" }]);
		expect(task && w.store.taskPresetOverride(task.id)).toBe("haiku-builder");
	});

	it("refuses a preset that does not exist before creating a session", async () => {
		const w = withPreset();

		await expect(
			w.service.start({ tracker: w.project.id, text: TEXT, preset: "ghost" }),
		).rejects.toThrow(/preset ghost does not exist/);
		expect(w.store.listIntakeSessions()).toEqual([]);
	});
});
