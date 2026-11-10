import { afterEach, describe, expect, it } from "vitest";
import { reportOf } from "../../src/evaluator/fixtures.js";
import {
	evaluate,
	evalWorld,
	giveContract,
	startBuild,
} from "./evaluate-world.js";
import type { World } from "./review-world.js";

let current: World | undefined;

afterEach(() => current?.reset());

const RUNBOOK = "Run `make dev`.\nLogs: /var/log/app.log\nDo not touch prod.";

const world = async (
	runbook: string | null,
	options: Parameters<typeof evalWorld>[0] = {},
) => {
	current = await evalWorld(options);

	if (runbook !== null) {
		current.store.updateSettings(current.project.id, { runbook });
	}

	return current;
};

const evaluatorSeed = async (w: World) => {
	await startBuild(w);
	await evaluate(w, [{ calls: [reportOf()] }]);

	return w.spawned.find((input) => input.title.startsWith("Evaluate "))?.prompt;
};

describe("the project runbook in the builder's seed", () => {
	it("a builder of a project with a runbook gets it after the project context", async () => {
		const w = await world(RUNBOOK);

		await startBuild(w);

		const prompt = w.spawned[0]?.prompt ?? "";

		expect(prompt).toContain(`## Project runbook\n\n${RUNBOOK}`);
		expect(prompt.indexOf("## Project context")).toBeLessThan(
			prompt.indexOf("## Project runbook"),
		);
		expect(prompt.indexOf("## Project runbook")).toBeLessThan(
			prompt.indexOf("## Recent comments"),
		);
	});

	it("a builder of a task without a contract gets it too", async () => {
		const w = await world(RUNBOOK, { contract: false });

		await startBuild(w);

		expect(w.spawned[0]?.prompt).toContain(`## Project runbook\n\n${RUNBOOK}`);
		expect(w.spawned[0]?.prompt).not.toContain("Definition of done");
	});

	it("the seed of a project without a runbook is the seed with the section taken out", async () => {
		const withRunbook = await world(RUNBOOK);

		await startBuild(withRunbook);

		const text = withRunbook.spawned[0]?.prompt ?? "";

		withRunbook.reset();
		current = undefined;

		const without = await world(null);

		await startBuild(without);

		expect(without.spawned[0]?.prompt).not.toContain("Project runbook");
		expect(without.spawned[0]?.prompt).toBe(
			text.replace(`## Project runbook\n\n${RUNBOOK}\n\n`, ""),
		);
	});

	it("is cut at 8000 characters", async () => {
		const w = await world("x".repeat(8000));

		await startBuild(w);

		expect(w.spawned[0]?.prompt).toContain(`\n\n${"x".repeat(8000)}\n\n`);
	});
});

describe("the project runbook in the evaluator's prompt", () => {
	it("is shown when the contract has no runbook of its own", async () => {
		const w = await world(RUNBOOK);

		expect(await evaluatorSeed(w)).toContain(`Project runbook: ${RUNBOOK}`);
	});

	it("is none when neither has one", async () => {
		const w = await world(null);

		expect(await evaluatorSeed(w)).toContain("Project runbook: none");
	});

	it("the contract's own runbook wins over the project's", async () => {
		const w = await world(RUNBOOK, { contract: false });

		giveContract(w, (draft) => ({ ...draft, runbook: "Only for this task" }));

		const seed = await evaluatorSeed(w);

		expect(seed).toContain("Project runbook: Only for this task");
		expect(seed).not.toContain("make dev");
	});
});
