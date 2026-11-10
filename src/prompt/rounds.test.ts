import { describe, expect, it } from "vitest";
import { contractOf } from "../contract/fixtures.js";
import { anchorBlock, CriterionStatus } from "../contract/index.js";
import type { Project, Task } from "../store/index.js";
import {
	NARROW_ROUND_RULE,
	NEVER_POLL_RULE,
	PROGRESS_SECTIONS,
	progressRules,
} from "./autonomy.js";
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

describe("the round rules", () => {
	it("hold the plan's narrow-round rule word for word", () => {
		expect(NARROW_ROUND_RULE).toBe(
			"Work only on the listed criteria. Do not start work that no criterion needs, however useful it looks. Ideas, cleanups and improvements you notice go to the `Ideas (not done)` section of PROGRESS.md, never into the code or the system. If you believe the goal or a criterion is wrong, do not redefine it: write it under `Needs owner` and keep working on the rest.",
		);
		expect(progressRules("ABC-1")).toContain(NARROW_ROUND_RULE);
	});

	it("tell the builder never to poll in a loop but to write Waiting for and stop", () => {
		expect(NEVER_POLL_RULE).toBe(
			"never poll in a loop; write `Waiting for: <time or event>` in PROGRESS.md and end your turn",
		);
		expect(progressRules("ABC-1")).toContain(NEVER_POLL_RULE);
	});

	it("name every PROGRESS.md section and the round line, and say only the evaluator declares the end", () => {
		const rules = progressRules("ABC-1");

		for (const section of PROGRESS_SECTIONS) {
			expect(rules).toContain(section);
		}

		expect(PROGRESS_SECTIONS.slice(0, 6)).toEqual([
			"Done",
			"Evidence",
			"Not done",
			"Next",
			"Waiting for",
			"Needs owner",
		]);
		expect(rules).toContain("`Round N: working on c2, c5`");
		expect(rules).toContain("You never declare the task finished");
		expect(rules).toContain("Never perform an action listed under Gates");
		expect(rules).toContain(
			"write exactly what is left under `Needs owner` in PROGRESS.md",
		);
	});
});

describe("seedPrompt with a contract", () => {
	it("opens with the anchor, then the round rules, before the description", () => {
		const contract = contractOf();
		const prompt = seedPrompt({ ...base, contract });
		const sections = prompt.split("\n\n## ").map((part) => part.split("\n")[0]);

		expect(sections.slice(0, 3)).toEqual([
			"# ABC-1 · Daily report",
			"Definition of done",
			"Rounds",
		]);
		expect(prompt).toContain(anchorBlock(contract));
		expect(prompt).toContain(NARROW_ROUND_RULE);
	});

	it("a fresh round names the round, the criteria still to do by id and the evaluator's instructions, and says to read the files first", () => {
		const contract = contractOf();
		const passed = {
			...contract,
			criteria: contract.criteria.map((item, index) =>
				index === 0
					? { ...item, status: CriterionStatus.Passed, evidence: "seen" }
					: item,
			),
		};
		const prompt = seedPrompt({
			...base,
			contract: passed,
			round: { number: 3, next: "Make c2 render (c2): run the dry run." },
		});
		const round = prompt.slice(prompt.indexOf("## This round"));

		expect(round).toContain("This is round 3.");
		expect(round).toContain("first read PROGRESS.md and DECISIONS.md");
		expect(round).toContain("- c2: The report renders without errors");
		expect(round).not.toContain("- c1:");
		expect(round).toContain("Make c2 render (c2): run the dry run.");
		expect(round).toContain(NARROW_ROUND_RULE);
		expect(prompt.indexOf("## Definition of done")).toBeLessThan(
			prompt.indexOf("## This round"),
		);
	});

	it("a first round says so, a later round without instructions says to go on", () => {
		const contract = contractOf();

		expect(
			seedPrompt({ ...base, contract, round: { number: 1, next: null } }),
		).toContain("this is the first round");
		expect(
			seedPrompt({ ...base, contract, round: { number: 2, next: null } }),
		).toContain("No new instructions from the evaluator");
	});

	it("a task without a contract gets no round text", () => {
		const prompt = seedPrompt(base);

		expect(prompt).not.toContain("PROGRESS.md");
		expect(prompt).not.toContain(NARROW_ROUND_RULE);
	});
});
