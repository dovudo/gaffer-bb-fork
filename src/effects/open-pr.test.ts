import { describe, expect, it, vi } from "vitest";
import { fakeAgentPorts } from "../../test/fakes/agent-ports.js";
import { characterize } from "../../test/fakes/characterize.js";
import { fakeContext } from "../../test/fakes/context.js";
import { fakeSettings } from "../../test/fakes/ports.js";
import type { BoardData } from "../flow/index.js";
import { Delivery, type Settings } from "../settings/index.js";
import { openPrEffect } from "./open-pr.js";
import { openPrParams } from "./params.js";

const ok = (stdout = "") => ({ ok: true, code: 0, stdout, output: stdout });
const prJson = JSON.stringify({
	url: "https://github.com/a/b/pull/9",
	number: 9,
	state: "OPEN",
	mergeCommit: null,
	baseRefName: "main",
});
const pr: Settings = { ...fakeSettings, delivery: Delivery.Pr, remote: "up" };

// gh finds no PR until `gh pr create` ran.
const setup = (settings: Settings = pr) => {
	const agent = fakeAgentPorts();
	let created = false;
	const exec = vi.fn(async (file: string, args: string[]) => {
		if (file === "gh" && args[1] === "create") {
			created = true;

			return ok("https://github.com/a/b/pull/9");
		}

		if (file === "gh" && args[1] === "view") {
			return created
				? ok(prJson)
				: { ok: false, code: 1, stdout: "", output: "no pull requests found" };
		}

		return ok();
	});

	agent.git.exec = exec;
	agent.ports.settings = () => settings;

	const data: BoardData = {
		taskId: agent.task.id,
		repoPath: "/repo",
		worktreePath: "/wt/abc-1",
		branch: "gaffer/abc-1",
	};
	const effect = openPrEffect(
		agent.ports,
		openPrParams.parse({ open: "pr_open" }),
	);

	return { ...agent, exec, data, effect };
};

describe("openPr", () => {
	it("checks, pushes to the configured remote, opens the PR and records it", async () => {
		const world = setup();
		const result = await characterize(world.effect, world.data);

		expect(result.goto).toBe("pr_open");
		expect(result.steps.slice(0, 4)).toEqual([
			"settings",
			"pr: preflight",
			"pr: push",
			"pr: open",
		]);
		expect(result.data).toMatchObject({
			prUrl: "https://github.com/a/b/pull/9",
			prNumber: 9,
			prState: "OPEN",
			reason: null,
		});
		expect(world.exec).toHaveBeenCalledWith(
			"git",
			["push", "-u", "up", "gaffer/abc-1"],
			"/wt/abc-1",
			expect.anything(),
		);
		expect(world.comments).toEqual([
			"Gaffer: PR #9 открыт: https://github.com/a/b/pull/9",
		]);
	});

	it("titles the PR with the task key and title and bases it on the project's base", async () => {
		const world = setup();

		await characterize(world.effect, world.data);

		const create = world.exec.mock.calls.find(
			([, args]) => args[1] === "create",
		);
		const args = create?.[1] ?? [];

		expect(args[args.indexOf("--title") + 1]).toBe(
			`${world.task.key}: Add sum`,
		);
		expect(args[args.indexOf("--base") + 1]).toBe("main");
		expect(args[args.indexOf("--head") + 1]).toBe("gaffer/abc-1");
	});

	it("a replay reuses every finished step: one push, one create, one comment", async () => {
		const world = setup();
		const context = fakeContext(world.data);

		await world.effect.run(context);
		await world.effect.run(context.rerun());

		const count = (word: string) =>
			world.exec.mock.calls.filter(([, args]) => args.includes(word)).length;

		expect(count("push")).toBe(1);
		expect(count("create")).toBe(1);
		expect(world.comments).toHaveLength(1);
	});

	it("parks the task when delivery is merge, pushing nothing", async () => {
		const world = setup({ ...pr, delivery: Delivery.Merge });
		const result = await characterize(world.effect, world.data);

		expect(result.goto).toBe("needs_human");
		expect(result.data?.reason).toContain("доставка настроена как merge");
		expect(world.exec).not.toHaveBeenCalled();
	});

	it("parks a task with no branch", async () => {
		const world = setup();
		const result = await characterize(world.effect, { taskId: world.task.id });

		expect(result.goto).toBe("needs_human");
		expect(world.exec).not.toHaveBeenCalled();
	});

	it("parks a task the store does not know", async () => {
		const world = setup();
		const result = await characterize(world.effect, {
			...world.data,
			taskId: "ghost",
		});

		expect(result.goto).toBe("needs_human");
		expect(result.data?.reason).toContain("не найдена");
	});

	it("an unconfigured project is parked with the settings hint", async () => {
		const world = setup();

		world.ports.settings = () => {
			throw new Error("settings of project ABC are not set");
		};

		const result = await characterize(
			openPrEffect(world.ports, openPrParams.parse({ open: "pr_open" })),
			world.data,
		);

		expect(result.goto).toBe("needs_human");
		expect(result.data?.reason).toContain(
			"settings of project ABC are not set",
		);
	});
});
