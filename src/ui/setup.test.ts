import { describe, expect, it } from "vitest";
import { DraftState, type FlowDraft } from "../board/ui.js";
import {
	AutoApprove,
	Delivery,
	GoalDelivery,
	MergeMethod,
} from "../settings/delivery.js";
import {
	Autonomy,
	HumanCheck,
	ThreadsMode,
	WatchdogMode,
} from "../settings/index.js";
import {
	boardControlsShown,
	canRecheck,
	HUMAN_CHECK_HELP,
	keepPolling,
	type LoadedSettings,
	mainHidden,
	nextIdleStreak,
	parseVerify,
	Screen,
	type SettingsDraft,
	screenOf,
	settingsDraft,
	settingsPatchOf,
	verifyLocked,
} from "./index.js";

const opened = (entries: [string, Screen][]) => new Map(entries);

describe("screenOf", () => {
	it.each([
		["A", true, opened([]), Screen.Setup],
		["A", true, opened([["A", Screen.Main]]), Screen.Main],
		["B", true, opened([["A", Screen.Main]]), Screen.Setup],
		["B", false, opened([["A", Screen.Settings]]), Screen.Main],
		["A", false, opened([["A", Screen.Settings]]), Screen.Settings],
		[
			"A",
			true,
			opened([
				["A", Screen.Main],
				["B", Screen.Main],
			]),
			Screen.Main,
		],
		[null, true, opened([]), Screen.Main],
	])("%s, needsFlow %s, %o → %s", (trackerId, needsFlow, map, screen) => {
		expect(screenOf({ trackerId, needsFlow, opened: map })).toBe(screen);
	});
});

describe("board controls and main hiding", () => {
	it("shows board controls only on Main", () => {
		expect(boardControlsShown(Screen.Main)).toBe(true);
		expect(boardControlsShown(Screen.Setup)).toBe(false);
		expect(boardControlsShown(Screen.Settings)).toBe(false);
	});

	it("hides main for a full panel only on Main", () => {
		expect(mainHidden(Screen.Main, true)).toBe(true);
		expect(mainHidden(Screen.Main, false)).toBe(false);
		expect(mainHidden(Screen.Setup, true)).toBe(false);
		expect(mainHidden(Screen.Settings, true)).toBe(false);
	});
});

const idle: FlowDraft = { state: DraftState.Running, idle: true };
const busy: FlowDraft = { state: DraftState.Running, idle: false };
const failed = (retry: boolean): FlowDraft => ({
	state: DraftState.Failed,
	reason: "no json block in the reply",
	retry,
});
const done: FlowDraft = {
	state: DraftState.Done,
	preview: { ok: false, issues: ["bad"] },
	draft: {},
};

describe("draft polling", () => {
	it.each([0, 1, 2])("keeps polling a Running streak of %i", (streak) => {
		expect(keepPolling(idle, streak)).toBe(true);
	});

	it("stops at IDLE_POLLS idle results, on Done and on Failed", () => {
		expect(keepPolling(idle, 3)).toBe(false);
		expect(keepPolling(done, 0)).toBe(false);
		expect(keepPolling(failed(true), 0)).toBe(false);
	});

	it("counts idle results and resets on a non-idle Running result", () => {
		expect(nextIdleStreak(idle, 2)).toBe(3);
		expect(nextIdleStreak(busy, 2)).toBe(0);
		expect(keepPolling(busy, nextIdleStreak(busy, 2))).toBe(true);
	});

	it("offers Check again after idle stops and on a retryable failure", () => {
		expect(canRecheck(idle, 3)).toBe(true);
		expect(canRecheck(idle, 2)).toBe(false);
		expect(canRecheck(failed(true), 0)).toBe(true);
		expect(canRecheck(failed(false), 0)).toBe(false);
		expect(canRecheck(done, 0)).toBe(false);
	});
});

const loaded: LoadedSettings = {
	base: "main",
	verify: [{ name: "tests", run: "npm test" }],
	install: null,
	maxAttempts: 3,
	pushAttempts: 3,
	worktreeRoot: "/work",
	repoPath: "/repo",
	machineId: null,
	presetName: null,
	investigateModel: "haiku",
	delivery: Delivery.Merge,
	remote: "origin",
	autoApprove: AutoApprove.Off,
	goalDelivery: GoalDelivery.Local,
	prMergeMethod: MergeMethod.Merge,
	tokenBudget: null,
	goalTokenBudget: null,
	roundTokenLimit: 3_000_000,
	maxWaitHours: 24,
	maxRunning: 2,
	autonomy: Autonomy.Strict,
	humanCheck: HumanCheck.Always,
	threads: ThreadsMode.Tidy,
	watchdog: WatchdogMode.On,
	runbook: null,
};

const edit = (fields: Partial<SettingsDraft>, from = loaded) =>
	settingsPatchOf(from, { ...settingsDraft(from), ...fields });

describe("settings form", () => {
	it("gives an empty patch for an unchanged draft", () => {
		expect(edit({})).toEqual({ patch: {} });
	});

	it("sends one key for one edit", () => {
		expect(edit({ maxAttempts: "5" })).toEqual({ patch: { maxAttempts: 5 } });
	});

	it("gives issues for a verify line without = and a non-integer", () => {
		expect(edit({ verify: "lint" })).toEqual({
			issues: [{ field: "verify", message: 'expected name=run, got "lint"' }],
		});
		expect(edit({ maxAttempts: "x" })).toEqual({
			issues: [{ field: "maxAttempts", message: "must be a whole number" }],
		});
	});

	it("reads the token budget: a number sets it, empty clears it, junk is an issue", () => {
		expect(edit({ tokenBudget: "250000" })).toEqual({
			patch: { tokenBudget: 250000 },
		});
		expect(edit({ tokenBudget: "" }, { ...loaded, tokenBudget: 5 })).toEqual({
			patch: { tokenBudget: null },
		});
		expect(edit({ tokenBudget: "0" })).toEqual({
			issues: [
				{
					field: "tokenBudget",
					message: "must be a whole number of tokens, or empty for no limit",
				},
			],
		});
		expect(edit({ tokenBudget: "1e6" })).toHaveProperty("issues");
	});

	it("reads the human check: always or gated, anything else is an issue, an unchanged draft sends nothing", () => {
		expect(settingsDraft(loaded).humanCheck).toBe("always");
		expect(edit({ humanCheck: "gated" })).toEqual({
			patch: { humanCheck: "gated" },
		});
		expect(edit({ humanCheck: "never" })).toEqual({
			issues: [{ field: "humanCheck", message: "must be always or gated" }],
		});
		expect(edit({ humanCheck: "" })).toHaveProperty("issues");
		expect(edit({})).toEqual({ patch: {} });
	});

	it("reads the threads mode: tidy or keep, anything else is an issue", () => {
		expect(settingsDraft(loaded).threads).toBe("tidy");
		expect(edit({ threads: "keep" })).toEqual({ patch: { threads: "keep" } });
		expect(edit({ threads: "hide" })).toEqual({
			issues: [{ field: "threads", message: "must be tidy or keep" }],
		});
	});

	it("reads the watchdog: on or off, anything else is an issue (ADR 0086)", () => {
		expect(settingsDraft(loaded).watchdog).toBe("on");
		expect(edit({ watchdog: "off" })).toEqual({ patch: { watchdog: "off" } });
		expect(edit({ watchdog: "maybe" })).toEqual({
			issues: [{ field: "watchdog", message: "must be on or off" }],
		});
	});

	it("explains the human check in the words of the owner", () => {
		expect(HUMAN_CHECK_HELP).toBe(
			"gated: a person checks only when the evaluator found a gate; always: every finished task waits for you",
		);
	});

	it("reads the round token limit: a number sets it, junk and zero are issues", () => {
		expect(edit({ roundTokenLimit: "500000" })).toEqual({
			patch: { roundTokenLimit: 500000 },
		});
		expect(edit({ roundTokenLimit: "0" })).toHaveProperty("issues");
		expect(edit({ roundTokenLimit: "" })).toHaveProperty("issues");
	});

	it("reads the runbook: text sets it as typed, emptying it clears it, an unchanged draft sends nothing", () => {
		const text = "Run make dev\n\nLogs in /var/log\n";

		expect(settingsDraft({ ...loaded, runbook: text }).runbook).toBe(text);
		expect(settingsDraft(loaded).runbook).toBe("");
		expect(edit({ runbook: text }, { ...loaded, runbook: text })).toEqual({
			patch: {},
		});
		expect(edit({ runbook: "Run make dev\n\nLogs" })).toEqual({
			patch: { runbook: "Run make dev\n\nLogs" },
		});
		expect(edit({ runbook: " \n" }, { ...loaded, runbook: "old" })).toEqual({
			patch: { runbook: null },
		});
	});

	it("reads the longest wait: 1 to 24 hours, junk and out of range are issues", () => {
		expect(edit({ maxWaitHours: "6" })).toEqual({
			patch: { maxWaitHours: 6 },
		});
		expect(edit({ maxWaitHours: "0" })).toHaveProperty("issues");
		expect(edit({ maxWaitHours: "25" })).toHaveProperty("issues");
		expect(edit({ maxWaitHours: "" })).toHaveProperty("issues");
		expect(edit({ maxWaitHours: "1.5" })).toHaveProperty("issues");
	});

	it("reads max running: 0 to 20, junk and out of range are issues", () => {
		expect(edit({ maxRunning: "0" })).toEqual({ patch: { maxRunning: 0 } });
		expect(edit({ maxRunning: "20" })).toEqual({ patch: { maxRunning: 20 } });
		expect(edit({ maxRunning: "21" })).toHaveProperty("issues");
		expect(edit({ maxRunning: "-1" })).toHaveProperty("issues");
		expect(edit({ maxRunning: "" })).toHaveProperty("issues");
		expect(edit({ maxRunning: "1.5" })).toHaveProperty("issues");
	});

	it("gives an issue for an emptied non-nullable field", () => {
		expect(edit({ base: " " })).toEqual({
			issues: [{ field: "base", message: "required" }],
		});
	});

	it("sends null for an emptied repoPath", () => {
		expect(edit({ repoPath: "" })).toEqual({ patch: { repoPath: null } });
	});

	it("round-trips a=b and trims both sides", () => {
		const from = { ...loaded, verify: [{ name: "a", run: "b" }] };

		expect(settingsDraft(from).verify).toBe("a=b");
		expect(edit({}, from)).toEqual({ patch: {} });
		expect(parseVerify(" a = b ")).toEqual({
			commands: [{ name: "a", run: "b" }],
		});
	});

	it("splits at the first = and skips whitespace-only lines", () => {
		expect(edit({ verify: "a=b=c\n   \nlint=npm run lint" })).toEqual({
			patch: {
				verify: [
					{ name: "a", run: "b=c" },
					{ name: "lint", run: "npm run lint" },
				],
			},
		});
	});

	it.each([
		["a name holding =", { name: "a=b", run: "c" }],
		["a run holding a newline", { name: "a", run: "b\nc" }],
		["an untrimmed name", { name: " a", run: "b" }],
	])("locks verify for %s and never sends it", (_label, command) => {
		const from = { ...loaded, verify: [command] };

		expect(verifyLocked([command])).toBe(true);
		expect(edit({ verify: "x=y" }, from)).toEqual({ patch: {} });
	});

	it("does not lock a plain command", () => {
		expect(verifyLocked([{ name: "a", run: "b" }])).toBe(false);
	});
});
