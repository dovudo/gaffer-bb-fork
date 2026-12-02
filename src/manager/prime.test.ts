import { describe, expect, it } from "vitest";
import { BOARD, bigBoard } from "./fixtures.js";
import { managerPrime, refreshMessage } from "./prime.js";
import { MAX_SNAPSHOT, snapshotText } from "./snapshot.js";

const place = {
	projectId: "proj_personal",
	workdir: "/src/gaffer-bb",
	note: null,
};

describe("managerPrime", () => {
	const text = managerPrime(BOARD, place);

	it("says who the manager is and that it answers in Russian", () => {
		expect(text).toContain("top-level manager for Gaffer");
		expect(text).toContain("Answer in Russian");
		expect(text).toContain(
			"Your working directory is the plugin's source checkout: /src/gaffer-bb",
		);
	});

	it("gives the board: counts per project, what waits with its recommendation, what runs, goals", () => {
		expect(text).toContain(
			"- TPG (ExampleProject Gaffer): Needs you 6, Working 1",
		);
		expect(text).toContain("- OC (Sample inbox): empty");
		expect(text).toContain("Waiting for the owner (2):");
		expect(text).toContain(
			"TPG-3 «TRA-463 · evaluate final code on driver cases»: Нужен ключ OpenRouter",
		);
		expect(text).toContain(
			"recommended: Взять ключ из ~/.config/tra-463/eval.env",
		);
		expect(text).toContain("- TPG-7 «Fix the parser» (Working)");
		expect(text).toContain("- TPG-10 «Ship TRA-463»: 3/7");
	});

	it("says how to read more", () => {
		expect(text).toContain("bb gaffer-bb help");
		expect(text).toContain("bb gaffer-bb show <KEY>");
		expect(text).toContain("bb gaffer-bb contract show <KEY>");
	});

	it("gives the rules for changing and deploying the plugin", () => {
		expect(text).toContain("Read AGENTS.md");
		expect(text).toContain("git worktree");
		expect(text).toContain("engine.effectName");
		expect(text).toContain("~/.bb/plugins/gaffer-bb/data.db");
		expect(text).toContain("bb plugin build . && bb plugin reload gaffer-bb");
		expect(text).toContain("Engine ready");
		expect(text).toContain("Never push without the owner's word");
		expect(text).toContain("Deploy only when the owner asks");
	});

	it("says when it runs without the source directory", () => {
		expect(
			managerPrime(BOARD, { ...place, workdir: null, note: "нет каталога" }),
		).toContain("without the plugin's source directory (нет каталога)");
	});
});

describe("snapshotText", () => {
	it("stays under the limit on a big board, keeping every section and saying what is left out", () => {
		const text = snapshotText(bigBoard());

		expect(text.length).toBeLessThanOrEqual(MAX_SNAPSHOT);
		expect(text).toContain("Waiting for the owner (120):");
		expect(text).toContain("Running (60):");
		expect(text).toContain("Goals (1):");
		expect(text).toMatch(/…and \d+ more/);
		expect(text).toContain("- TPG-10 «Ship TRA-463»: 3/7");
	});

	it("keeps the whole prime prompt near the limit", () => {
		expect(managerPrime(bigBoard(), place).length).toBeLessThan(
			MAX_SNAPSHOT + 3000,
		);
	});

	it("says none for an empty board", () => {
		const text = snapshotText({
			projects: [],
			waiting: [],
			running: [],
			goals: [],
		});

		expect(text).toContain("Waiting for the owner (0):\n- none");
	});
});

describe("refreshMessage", () => {
	it("is a fresh snapshot that asks nothing", () => {
		const text = refreshMessage(BOARD);

		expect(text).toContain("fresh snapshot");
		expect(text).toContain("Waiting for the owner (2):");
	});
});
