import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = new URL("..", import.meta.url).pathname;

const sources = (dir: string): string[] =>
	readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);

		if (statSync(path).isDirectory()) {
			return sources(path);
		}

		return /\.tsx?$/.test(name) && !/\.test\.ts$/.test(name) ? [path] : [];
	});

// What only the evaluator may call (ADR 0050): it changes a criterion's status or evidence.
const EVALUATOR_ONLY = ["applyEvaluation", "recordEvaluation"];
// The raw writers: whoever uses them can write any contract, status included.
const RAW_WRITERS = ["writeContract", "saveContractData", "addContractData"];

const using = (dirs: string[], names: string[]) =>
	dirs
		.flatMap((dir) => sources(join(SRC, dir)))
		.filter((path) => {
			const text = readFileSync(path, "utf8");

			return names.some((name) => text.includes(name));
		})
		.map((path) => path.replace(SRC, ""));

describe("who can change a criterion's status or evidence", () => {
	it("is not reachable from what a builder or an owner can call", () => {
		expect(using(["board", "cli", "rpc", "autonomy"], EVALUATOR_ONLY)).toEqual(
			[],
		);
		expect(using(["board", "cli", "rpc", "autonomy"], RAW_WRITERS)).toEqual([]);
	});

	it("is called only by the evaluator's checks and the evaluate effect (ADR 0052)", () => {
		expect(
			using(
				["effects", "evaluator", "server", "lifecycle", "engine"],
				EVALUATOR_ONLY,
			),
		).toEqual(["effects/evaluate.ts", "evaluator/validate.ts"]);
	});

	it("finds a writer where it is expected, so the scan above is not blind", () => {
		expect(using(["contract"], EVALUATOR_ONLY)).toEqual([
			"contract/evaluate.ts",
			"contract/index.ts",
		]);
		// The owner's paths: the contract editor and a triage proposal the owner accepted (ADR 0063).
		expect(using(["board"], ["saveDraft"])).toEqual([
			"board/proposal.ts",
			"board/task-contract-handlers.ts",
		]);
	});
});
