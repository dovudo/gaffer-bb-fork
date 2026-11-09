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
});
