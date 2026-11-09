import { describe, expect, it } from "vitest";
import { characterize } from "../../test/fakes/characterize.js";
import { fakeGit } from "../../test/fakes/git.js";
import { fakePorts, fakeSettings } from "../../test/fakes/ports.js";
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
const gate = (ports: Ports) =>
	approvalGateEffect(ports, { manual: "review", auto: "pr_opening" });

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
				"Автоодобрено: проверки зелёные, AI-ревью пройдено",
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
			expect.stringContaining("AI-ревью пропущено (только документация)"),
		);
	});

	it.each([
		["no verdict", { aiVerdict: null }, "AI-ревью не подтверждено"],
		[
			"a verdict for another commit",
			{ aiVerdict: { sha: "zzz", verdict: "passed" as const } },
			"AI-ревью не подтверждено",
		],
		["no review", { review: null }, "нет результата проверок"],
	])("%s waits for the person with a reason", async (_name, patch, why) => {
		const ports = fakePorts({ settings: () => auto });
		const result = await characterize(gate(ports), { ...green, ...patch });

		expect(result.goto).toBe("review");
		expect(ports.comment).toHaveBeenCalledWith(
			"t1",
			expect.stringContaining(`Автоодобрение пропущено: ${why}`),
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
			expect.stringContaining("настройки не прочитаны"),
		);
	});
});
