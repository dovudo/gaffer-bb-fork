import { describe, expect, it } from "vitest";
import { createTestCli } from "../../test/fakes/cli.js";
import { defaultSettings, settingFlags } from "../settings/index.js";
import { writeSettingsRow } from "../store/test-db.js";
import { settingsFields } from "./settings-options.js";

const set = (...args: string[]) => ["settings", "set", ...args];
const show = ["settings", "show"];

describe("settings", () => {
	it("has a settings set option for every flag that messages name", () => {
		for (const flag of Object.values(settingFlags)) {
			expect(Object.keys(settingsFields)).toContain(flag.slice(2));
		}
	});

	it("shows the defaults of an unconfigured project, and --reset alone configures it", async () => {
		const cli = createTestCli();
		const fresh = await cli.json(show);
		const text = await cli.run(show);

		expect(fresh.body).toMatchObject({
			project: { prefix: "ABC" },
			configured: false,
			settings: defaultSettings,
		});
		expect(text.stdout).toContain(
			"Configured         no (effects go to needs_human",
		);
		expect(text.stdout).toContain(
			"Repo path          - (none: set --repo-path)",
		);
		expect(text.stdout).toContain("Preset             - (none set)");
		expect(text.stdout).toContain("Verify             - (no checks)");

		const reset = await cli.run(set("--reset"));
		const after = await cli.json(show);

		expect(reset.stdout).toBe("Updated settings of project ABC");
		expect(after.body).toMatchObject({
			configured: true,
			settings: defaultSettings,
		});
		expect(cli.changes).toHaveLength(1);
	});

	it("shows where the repository comes from", async () => {
		const cli = createTestCli();
		await cli.run([
			"project",
			"create",
			"--name",
			"Linked",
			"--prefix",
			"LNK",
			"--bb-project",
			"proj_1",
		]);
		const linked = await cli.run([...show, "--project", "LNK"]);

		await cli.run(set("--project", "LNK", "--repo-path", "/repo"));
		const explicit = await cli.run([...show, "--project", "LNK"]);

		expect(linked.stdout).toContain(
			"Repo path          - (uses linked bb project)",
		);
		expect(explicit.stdout).toContain("Repo path          /repo");
		expect(explicit.stdout).toContain("Project            LNK — Linked");
	});

	it("changes only the given fields; --verify replaces the list and --clear-verify empties it", async () => {
		const cli = createTestCli();
		await cli.run(set("--base", "dev", "--verify", "tests=npm test"));
		await cli.run(set("--preset", "p"));

		expect((await cli.json(show)).body.settings).toMatchObject({
			base: "dev",
			presetName: "p",
			verify: [{ name: "tests", run: "npm test" }],
		});
		expect((await cli.run(show)).stdout).toContain(
			"Preset             p (missing)",
		);
		expect((await cli.run(show)).stdout).toContain(
			"Verify             tests=npm test",
		);

		await cli.run(set("--verify", "lint=a=b", "--verify", "types=tsc"));

		expect((await cli.json(show)).body.settings.verify).toEqual([
			{ name: "lint", run: "a=b" },
			{ name: "types", run: "tsc" },
		]);

		await cli.run(set("--install", "npm ci", "--repo-path", "/repo"));
		await cli.run(
			set(
				"--clear-verify",
				"--clear-preset",
				"--clear-install",
				"--clear-repo-path",
			),
		);

		expect((await cli.json(show)).body.settings).toMatchObject({
			base: "dev",
			verify: [],
			presetName: null,
			install: null,
			repoPath: null,
		});
	});

	it("sets and clears the token budget", async () => {
		const cli = createTestCli();

		await cli.run(set("--token-budget", "250000"));
		expect((await cli.json(show)).body.settings).toMatchObject({
			tokenBudget: 250000,
		});

		await cli.run(set("--clear-token-budget"));
		expect((await cli.json(show)).body.settings).toMatchObject({
			tokenBudget: null,
		});
	});

	it("sets the round token limit and reads the default for old rows", async () => {
		const cli = createTestCli();

		await cli.run(set("--base", "dev"));
		expect((await cli.json(show)).body.settings.roundTokenLimit).toBe(
			3_000_000,
		);

		await cli.run(set("--round-token-limit", "900000"));
		expect((await cli.json(show)).body.settings.roundTokenLimit).toBe(900_000);
	});

	it("sets the runbook from text or a file, shows it, and clears it", async () => {
		const cli = createTestCli({
			"/work/runbook.md": "Run `npm test`.\nLogs: /var/log",
		});

		await cli.run(set("--base", "dev"));
		expect((await cli.json(show)).body.settings.runbook).toBeNull();
		expect((await cli.run(show)).stdout).toContain(
			"Runbook            - (none)",
		);

		await cli.run(set("--runbook", "Start with make dev"));
		expect((await cli.json(show)).body.settings.runbook).toBe(
			"Start with make dev",
		);
		expect((await cli.run(show)).stdout).toContain(
			"Runbook            19 chars: Start with make dev",
		);

		const file = await cli.run(set("--runbook-file", "runbook.md"), {
			cwd: "/work",
		});

		expect(file.exitCode).toBe(0);
		expect((await cli.json(show)).body.settings.runbook).toBe(
			"Run `npm test`.\nLogs: /var/log",
		);

		await cli.run(set("--clear-runbook"));
		expect((await cli.json(show)).body.settings.runbook).toBeNull();
	});

	it("refuses an unreadable runbook file, a runbook over 8000 characters and conflicting options", async () => {
		const cli = createTestCli({ "/w/big.md": "x".repeat(8001) });

		const missing = await cli.run(set("--runbook-file", "/w/none.md"));
		const big = await cli.run(set("--runbook-file", "/w/big.md"));
		const both = await cli.run(set("--runbook", "a", "--clear-runbook"));
		const two = await cli.run(
			set("--runbook", "a", "--runbook-file", "/w/big.md"),
		);

		expect(missing.exitCode).not.toBe(0);
		expect(missing.stderr).toContain("could not read /w/none.md");
		expect(big.exitCode).not.toBe(0);
		expect(big.stderr).toContain("--runbook");
		expect(both.exitCode).not.toBe(0);
		expect(two.exitCode).not.toBe(0);
		expect((await cli.json(show)).body.settings.runbook).toBeNull();

		const edge = await cli.run(set("--runbook", "y".repeat(8000)));

		expect(edge.exitCode).toBe(0);
	});

	it("sets the longest wait, reads the default for old rows and refuses over 24", async () => {
		const cli = createTestCli();

		await cli.run(set("--base", "dev"));
		expect((await cli.json(show)).body.settings.maxWaitHours).toBe(24);

		await cli.run(set("--max-wait-hours", "6"));
		expect((await cli.json(show)).body.settings.maxWaitHours).toBe(6);
		expect((await cli.run(set("--max-wait-hours", "25"))).exitCode).not.toBe(0);
	});

	it("sets max running 0 to 20, reads 2 for old rows and refuses out of range", async () => {
		const cli = createTestCli();

		await cli.run(set("--base", "dev"));
		expect((await cli.json(show)).body.settings.maxRunning).toBe(2);

		await cli.run(set("--max-running", "0"));
		expect((await cli.json(show)).body.settings.maxRunning).toBe(0);
		await cli.run(set("--max-running", "20"));
		expect((await cli.json(show)).body.settings.maxRunning).toBe(20);
		expect((await cli.run(set("--max-running", "21"))).exitCode).not.toBe(0);
		expect((await cli.run(set("--max-running", "-1"))).exitCode).not.toBe(0);
		expect((await cli.json(show)).body.settings.maxRunning).toBe(20);
	});

	it("maps every value option to its field", async () => {
		const cli = createTestCli();
		await cli.run(
			set(
				"--base",
				"dev",
				"--verify",
				"tests=npm test",
				"--install",
				"npm ci",
				"--max-attempts",
				"4",
				"--push-attempts",
				"5",
				"--worktree-root",
				"/trees",
				"--repo-path",
				"/repo",
				"--machine",
				"host_srv",
				"--preset",
				"p",
				"--investigate-model",
				"model-x",
				"--delivery",
				"pr",
				"--remote",
				"upstream",
				"--auto-approve",
				"when-green",
				"--goal-delivery",
				"pr",
				"--pr-merge-method",
				"squash",
				"--autonomy",
				"off",
				"--threads",
				"keep",
				"--watchdog",
				"off",
			),
		);

		expect((await cli.json(show)).body.settings).toEqual({
			base: "dev",
			verify: [{ name: "tests", run: "npm test" }],
			install: "npm ci",
			maxAttempts: 4,
			pushAttempts: 5,
			worktreeRoot: "/trees",
			repoPath: "/repo",
			machineId: "host_srv",
			presetName: "p",
			investigateModel: "model-x",
			delivery: "pr",
			remote: "upstream",
			autoApprove: "when-green",
			goalDelivery: "pr",
			prMergeMethod: "squash",
			tokenBudget: null,
			goalTokenBudget: null,
			roundTokenLimit: 3_000_000,
			maxWaitHours: 24,
			maxRunning: 2,
			humanCheck: "always",
			autonomy: "off",
			threads: "keep",
			watchdog: "off",
			runbook: null,
		});
	});

	it("sets and clears the goal token budget (ADR 0076)", async () => {
		const cli = createTestCli();

		await cli.run(set("--base", "dev", "--goal-token-budget", "30000000"));
		expect((await cli.json(show)).body.settings.goalTokenBudget).toBe(
			30_000_000,
		);
		expect((await cli.run(show)).stdout).toContain("Goal token budget");

		await cli.run(set("--clear-goal-token-budget"));
		expect((await cli.json(show)).body.settings.goalTokenBudget).toBeNull();
	});

	it("sets the human check, reads old rows as always and refuses other values", async () => {
		const cli = createTestCli();

		await cli.run(set("--base", "dev"));
		expect((await cli.json(show)).body.settings.humanCheck).toBe("always");

		await cli.run(set("--human-check", "gated"));
		expect((await cli.json(show)).body.settings.humanCheck).toBe("gated");

		const rows = await cli.run(show);

		expect(rows.stdout).toContain("Human check");
		expect(rows.stdout).toContain("gated");

		expect((await cli.run(set("--human-check", "never"))).exitCode).not.toBe(0);
		expect((await cli.json(show)).body.settings.humanCheck).toBe("gated");

		await cli.run(set("--human-check", "always"));
		expect((await cli.json(show)).body.settings.humanCheck).toBe("always");
	});

	it("reads settings stored before the autonomy field as strict", async () => {
		const cli = createTestCli();
		await cli.run(set("--base", "dev"));
		expect((await cli.json(show)).body.settings.autonomy).toBe("strict");
		await cli.run(set("--autonomy", "off"));
		expect((await cli.json(show)).body.settings.autonomy).toBe("off");
		await cli.run(set("--autonomy", "strict"));
		expect((await cli.json(show)).body.settings.autonomy).toBe("strict");
	});

	it("keeps settings stored before the machine field and reads them as this machine", async () => {
		const cli = createTestCli();
		await cli.run(set("--base", "dev"));
		expect((await cli.json(show)).body.settings.machineId).toBeNull();
		await cli.run(set("--machine", "host_srv"));
		expect((await cli.json(show)).body.settings).toMatchObject({
			base: "dev",
			machineId: "host_srv",
		});
		await cli.run(set("--clear-machine"));
		expect((await cli.json(show)).body.settings.machineId).toBeNull();
	});

	it("reads a row stored before delivery existed as local merge, keeping every stored field", async () => {
		const cli = createTestCli();
		const projectId = cli.store.listProjects()[0]?.id ?? "";

		writeSettingsRow(
			cli.db,
			projectId,
			'{"base":"dev","machineId":"host_srv","verify":[{"name":"t","run":"x"}]}',
		);

		const shown = await cli.json(show);

		expect(shown.body.settings).toMatchObject({
			base: "dev",
			machineId: "host_srv",
			verify: [{ name: "t", run: "x" }],
			delivery: "merge",
			remote: "origin",
			autoApprove: "off",
		});

		await cli.run(set("--delivery", "pr"));
		expect((await cli.json(show)).body.settings).toMatchObject({
			base: "dev",
			machineId: "host_srv",
			delivery: "pr",
		});
	});

	it("shows delivery, remote and auto-approve", async () => {
		const cli = createTestCli();
		await cli.run(set("--delivery", "pr", "--remote", "upstream"));
		const text = await cli.run(show);

		expect(text.stdout).toContain("Delivery           pr (push to upstream");
		expect(text.stdout).toContain("Remote             upstream");
		expect(text.stdout).toContain("Auto-approve       off (a person approves)");
	});

	it("refuses auto-approve with a local merge and writes nothing", async () => {
		const cli = createTestCli();
		await cli.run(set("--base", "dev"));

		const refused = await cli.json(set("--auto-approve", "when-green"));

		expect(refused.body.error).toMatchObject({ code: "invalid_settings" });
		expect(refused.body.error.message).toContain("--auto-approve");
		expect(refused.body.error.message).toContain("delivery pr");
		expect((await cli.json(show)).body.settings.autoApprove).toBe("off");

		await cli.run(set("--delivery", "pr", "--auto-approve", "when-green"));
		expect((await cli.json(show)).body.settings).toMatchObject({
			delivery: "pr",
			autoApprove: "when-green",
		});

		const back = await cli.json(set("--delivery", "merge"));

		expect(back.body.error.code).toBe("invalid_settings");
		expect((await cli.json(show)).body.settings.delivery).toBe("pr");
	});

	it("rejects an unknown delivery and a bad remote name", async () => {
		const cli = createTestCli();
		const unknown = await cli.json(set("--delivery", "ftp"));
		const remote = await cli.json(set("--remote", "bad name"));

		expect(unknown.body.error).toBeDefined();
		expect(remote.body.error.message).toContain("--remote");
	});

	it("starts from the defaults with --reset combined with fields", async () => {
		const cli = createTestCli();
		await cli.run(set("--base", "dev", "--max-attempts", "5"));
		await cli.run(
			set(
				"--reset",
				"--base",
				"main",
				"--preset",
				"p",
				"--verify",
				"tests=npm test",
			),
		);

		expect((await cli.json(show)).body.settings).toEqual({
			...defaultSettings,
			presetName: "p",
			verify: [{ name: "tests", run: "npm test" }],
		});
	});

	it("names the flag of an invalid value and refuses a verify value without =", async () => {
		const cli = createTestCli();
		const relative = await cli.json(set("--worktree-root", "rel"));
		const empty = await cli.json(set("--verify", "=npm test"));
		const bare = await cli.json(set("--verify", "lint"));

		expect(relative.body.error).toMatchObject({
			code: "invalid_settings",
			message: "--worktree-root: must be an absolute path",
		});
		expect(empty.body.error.message).toMatch(/^--verify 0\.name: /);
		expect(bare.body.error).toMatchObject({
			code: "invalid_value",
			message: "--verify lint: use name=run",
		});
		expect((await cli.json(show)).body.configured).toBe(false);
	});

	it("fails show on a corrupt row, and --reset or the bad field repairs it", async () => {
		const cli = createTestCli();
		const projectId = cli.store.listProjects()[0]?.id ?? "";
		const corrupt = () =>
			writeSettingsRow(cli.db, projectId, '{"maxAttempts":0}');

		corrupt();
		const failed = await cli.json(show);

		expect(failed.body.error.code).toBe("invalid_settings");
		expect(failed.body.error.message).toContain("or set --max-attempts");

		await cli.run(set("--reset"));
		expect((await cli.json(show)).body.settings.maxAttempts).toBe(2);

		corrupt();
		await cli.run(set("--max-attempts", "3"));
		expect((await cli.json(show)).body.settings.maxAttempts).toBe(3);
	});

	it("reports a store failure that is not about settings as command_failed", async () => {
		const cli = createTestCli();
		cli.store.updateSettings = () => {
			throw new Error("database is locked");
		};

		const failed = await cli.json(set("--base", "dev"));

		expect(failed.body.error).toMatchObject({
			code: "command_failed",
			message: "database is locked",
		});
	});

	it("needs at least one option and at most one of a value and its clear flag", async () => {
		const cli = createTestCli();
		const none = await cli.json(set());
		const both = await cli.json(set("--preset", "p", "--clear-preset"));

		expect(none.body.error.code).toBe("missing_required");
		expect(both.body.error.code).toBe("unexpected_argument");
		expect((await cli.json(show)).body.configured).toBe(false);
	});
});
