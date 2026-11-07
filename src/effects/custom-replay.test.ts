import { describe, expect, it } from "vitest";
import { customPorts, LINT } from "../../test/fakes/custom-ports.js";
import { replayContext, stopMessage } from "../../test/fakes/replay-context.js";
import { InterruptAt, type StoredStep } from "../../test/fakes/replay-types.js";
import { customEffect } from "./custom.js";
import { customSubject } from "./custom-subject.js";
import type { CustomParams } from "./types.js";

const NOTE = "note: custom script lint passed";
const STEP = "custom: script lint";

const launchOf =
	(setup: ReturnType<typeof customPorts>, params: CustomParams = LINT) =>
	(
		checkpoint: { name: string; at: InterruptAt }[],
		stored: StoredStep[] = [],
	) => {
		const replay = replayContext(
			{ taskId: setup.taskId, repoPath: "/repo" },
			"launch-1",
			checkpoint,
			stored,
		);

		return {
			replay,
			done: customEffect(setup.ports, params).run(replay.context),
		};
	};

describe("custom replay", () => {
	it("does not run the script again after a stop before the note", async () => {
		const setup = customPorts();
		const first = launchOf(setup)([{ name: NOTE, at: InterruptAt.Before }]);
		const before = { name: NOTE, at: InterruptAt.Before };

		await expect(first.done).rejects.toThrow(stopMessage(before));

		const second = launchOf(setup)([], first.replay.stored);

		expect((await second.done).goto).toBe("review");
		expect(setup.requests).toHaveLength(1);
		expect(second.replay.ran).toEqual([`launch-1:${NOTE}`]);
		expect(setup.ports.comment).toHaveBeenCalledTimes(1);
	});

	it("runs the script again under the same key after a crash inside its step", async () => {
		const setup = customPorts();
		const first = launchOf(setup)([{ name: STEP, at: InterruptAt.After }]);

		await expect(first.done).rejects.toThrow("replay stopped after");
		await launchOf(setup)([], first.replay.stored).done;

		const [once, again] = setup.requests.map((request) => request.env);

		expect(setup.requests).toHaveLength(2);
		expect(again?.GAFFER_STEP_KEY).toBe(`launch-1:${STEP}`);
		expect(again?.GAFFER_STEP_ID).toBe(once?.GAFFER_STEP_ID);
	});

	it("rejects a changed command at its position", async () => {
		const setup = customPorts();
		const { script: _script, ...base } = LINT;
		const old = { ...base, command: "npm run lint" };
		const changed = { ...base, command: "npm run lint -- --fix" };
		const first = launchOf(
			setup,
			old,
		)([
			{
				name: `note: custom ${customSubject(old)} passed`,
				at: InterruptAt.Before,
			},
		]);

		await expect(first.done).rejects.toThrow("replay stopped");
		await expect(
			launchOf(setup, changed)([], first.replay.stored).done,
		).rejects.toThrow(
			`replay mismatch: expected custom: ${customSubject(old)}, got custom: ${customSubject(changed)}`,
		);
	});

	it("rejects stored steps in another order at the first difference", async () => {
		const setup = customPorts();
		const stored = [
			{ name: "custom cwd", value: null },
			{ name: "settings", value: null },
		];

		await expect(launchOf(setup)([], stored).done).rejects.toThrow(
			"replay mismatch: expected custom cwd, got settings",
		);
	});

	it("rejects a duplicate checkpoint", () => {
		const twice = { name: NOTE, at: InterruptAt.Before };

		expect(() =>
			replayContext({ taskId: "t1" }, "l", [twice, twice], []),
		).toThrow("duplicate checkpoint");
	});
});
