import { describe, expect, it } from "vitest";
import { contractOf } from "../contract/fixtures.js";
import { anchorBlock } from "../contract/index.js";
import type { Project, Task } from "../store/index.js";
import { seedPrompt } from "./seed.js";

const task: Task = {
	id: "t1",
	projectId: "p1",
	number: 1,
	key: "ABC-1",
	title: "Daily report",
	description: "Send the report.",
	priority: "none" as Task["priority"],
	parentTaskId: null,
	position: 1,
	stage: "backlog" as Task["stage"],
	createdAt: "now",
	updatedAt: "now",
};
const project: Project = {
	id: "p1",
	prefix: "ABC",
	name: "Demo",
	nextTaskNumber: 2,
	bbProjectId: null,
	createdAt: "now",
	archivedAt: null,
};
const base = {
	task,
	project,
	comments: [],
	presetInstructions: "",
	extraInstructions: "",
};

describe("seedPrompt", () => {
	it("has a Definition of done section from the anchor when the task has a contract", () => {
		const value = contractOf();
		const prompt = seedPrompt({ ...base, contract: value });

		expect(prompt).toContain(`## Definition of done\n\n${anchorBlock(value)}`);
		// It opens the prompt: right after the title, before the description.
		expect(prompt.indexOf("## Definition of done")).toBeLessThan(
			prompt.indexOf("## Description"),
		);
	});

	it("is exactly the old prompt for a task without a contract", () => {
		const prompt = seedPrompt(base);

		expect(prompt).not.toContain("Definition of done");
		const expected = [
			"# ABC-1 · Daily report",
			"## Description\n\nSend the report.",
			"## Project context\n\n- Name: Demo",
			"## Recent comments\n\nNone.",
			'## Report-back contract\n\nYou are working on task ABC-1. Comment substantive updates with: bb gaffer-bb comment ABC-1 --body "...". Do not change the task status: Gaffer verifies and merges when you stop. Your thread is already attached to the task.',
		].join("\n\n");

		expect(prompt).toBe(`${expected}\n`);
	});

	it("has a Project runbook section after the project context when the project has one, with or without a contract", () => {
		const runbook = "Run make dev.\nLogs: /var/log/app.log";

		for (const prompt of [
			seedPrompt({ ...base, runbook }),
			seedPrompt({ ...base, runbook, contract: contractOf() }),
		]) {
			expect(prompt).toContain(
				`## Project runbook\n\n${runbook}\n\n## Recent comments`,
			);
			expect(prompt.indexOf("## Project context")).toBeLessThan(
				prompt.indexOf("## Project runbook"),
			);
		}
	});

	it("is exactly the old prompt without a runbook: null, empty and blank leave nothing behind", () => {
		const old = seedPrompt(base);

		expect(seedPrompt({ ...base, runbook: null })).toBe(old);
		expect(seedPrompt({ ...base, runbook: "" })).toBe(old);
		expect(seedPrompt({ ...base, runbook: " \n " })).toBe(old);
		expect(old).not.toContain("runbook");

		const withContract = seedPrompt({ ...base, contract: contractOf() });

		expect(seedPrompt({ ...base, contract: contractOf(), runbook: null })).toBe(
			withContract,
		);
	});

	it("cuts the runbook at 8000 characters", () => {
		const prompt = seedPrompt({ ...base, runbook: "z".repeat(9000) });

		expect(prompt).toContain(`\n\n${"z".repeat(8000)}\n\n`);
		expect(prompt).not.toContain("z".repeat(8001));
	});
});
