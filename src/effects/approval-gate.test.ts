import { describe, expect, it } from "vitest";
import { characterize } from "../../test/fakes/characterize.js";
import { fakeGit } from "../../test/fakes/git.js";
import { fakePorts, fakeSettings } from "../../test/fakes/ports.js";
import { draftOf } from "../contract/fixtures.js";
import { saveDraft } from "../contract/index.js";
import { contractWorld } from "../contract/world.js";
import type { BoardData } from "../flow/index.js";
import { AutoApprove, Delivery, type Settings } from "../settings/index.js";
import { approvalGateEffect } from "./approval-gate.js";
import type { Ports } from "./ports.js";

const green: BoardData = {
	taskId: "t1",
	repoPath: "/repo",
	branch: "gaffer/abc-1",
	review: {
		reviewedSha: "abc1234567",
		commits: [],
		diffStat: "",
		verify: [{ name: "tests", ok: true, output: "" }],
	},
	aiVerdict: { sha: "abc1234567", verdict: "passed" },
};
const auto: Settings = {
	...fakeSettings,
	delivery: Delivery.Pr,
	autoApprove: AutoApprove.WhenGreen,
};
const gate = (ports: Ports, evaluated = false) =>
	approvalGateEffect(ports, {
		manual: "review",
		auto: "pr_opening",
		evaluated,
	});

describe("approvalGate", () => {
	it("with autoApprove off goes to the person after reading settings only", async () => {
		const ports = fakePorts();
		const result = await characterize(gate(ports), green);

		expect(result).toMatchObject({ goto: "review", steps: ["settings"] });
		expect(ports.comment).not.toHaveBeenCalled();
	});

	it("when green goes to the PR with the comment, after the head check", async () => {
		const ports = fakePorts({ settings: () => auto });
		const result = await characterize(gate(ports), green);

		expect(result.goto).toBe("pr_opening");
		expect(result.steps).toEqual([
			"settings",
			"branch head",
			expect.stringContaining(
				"Auto-approved: checks are green, AI review passed",
			),
		]);
	});

	it("names a skipped docs-only review in the comment", async () => {
		const ports = fakePorts({ settings: () => auto });

		await characterize(gate(ports), {
			...green,
			aiVerdict: { sha: "abc1234567", verdict: "skipped_docs" },
		});

		expect(ports.comment).toHaveBeenCalledWith(
			"t1",
			expect.stringContaining("AI review skipped (documentation only)"),
		);
	});

	it.each([
		["no verdict", { aiVerdict: null }, "AI review is not confirmed"],
		[
			"a verdict for another commit",
			{ aiVerdict: { sha: "zzz", verdict: "passed" as const } },
			"AI review is not confirmed",
		],
		["no review", { review: null }, "no check result"],
	])("%s waits for the person with a reason", async (_name, patch, why) => {
		const ports = fakePorts({ settings: () => auto });
		const result = await characterize(gate(ports), { ...green, ...patch });

		expect(result.goto).toBe("review");
		expect(ports.comment).toHaveBeenCalledWith(
			"t1",
			expect.stringContaining(`Auto-approval skipped: ${why}`),
		);
	});

	it("a moved branch waits for the person", async () => {
		const ports = fakePorts({
			settings: () => auto,
			git: fakeGit({ headOf: async () => "other" }),
		});
		const result = await characterize(gate(ports), green);

		expect(result.goto).toBe("review");
	});

	it("never auto-approves with a local merge, even for a forced settings row", async () => {
		const ports = fakePorts({
			settings: () => ({ ...auto, delivery: Delivery.Merge }),
		});
		const result = await characterize(gate(ports), green);

		expect(result.goto).toBe("review");
	});

	it("unreadable settings wait for the person, and say so", async () => {
		const ports = fakePorts({
			settings: () => {
				throw new Error("settings of project ABC are not set");
			},
		});
		const result = await characterize(gate(ports), green);

		expect(result.goto).toBe("review");
		expect(ports.comment).toHaveBeenCalledWith(
			"t1",
			expect.stringContaining("settings could not be read"),
		);
	});

	describe("a task with a contract (ADR 0056)", () => {
		const withContract = () => {
			const world = contractWorld();
			const task = world.task();

			expect(saveDraft(world.store, task.id, draftOf())).toMatchObject({
				ok: true,
			});

			return {
				data: { ...green, taskId: task.id },
				ports: fakePorts({
					settings: () => auto,
					store: world.store as unknown as Ports["store"],
				}),
			};
		};

		it("auto-approves only after the evaluator passed this very commit", async () => {
			const { data, ports } = withContract();
			const result = await characterize(gate(ports, true), {
				...data,
				judgedDone: { sha: "abc1234567" },
			});

			expect(result.goto).toBe("pr_opening");
		});

		it("a flow without an evaluator keeps auto-approving a task that has a contract", async () => {
			const { data, ports } = withContract();
			const result = await characterize(gate(ports), data);

			expect(result.goto).toBe("pr_opening");
		});

		it.each([
			["no evaluator verdict", undefined],
			["a verdict for another commit", { sha: "zzz" }],
			["a verdict of a task without git", { sha: null }],
		])("%s waits for the person with a reason", async (_name, judgedDone) => {
			const { data, ports } = withContract();
			const result = await characterize(gate(ports, true), {
				...data,
				...(judgedDone ? { judgedDone } : {}),
			});

			expect(result.goto).toBe("review");
			expect(ports.comment).toHaveBeenCalledWith(
				data.taskId,
				expect.stringContaining(
					"Auto-approval skipped: the evaluator has not passed this version of the branch",
				),
			);
		});
	});
});
