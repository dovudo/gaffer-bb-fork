import { execFileSync } from "node:child_process";
import {
	existsSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type Exec, realExec } from "../git/index.js";
import {
	abortableSleep,
	type Detached,
	detachedRun,
	ReplyKind,
} from "./index.js";

// The detached runner over real bash and git in a temporary repository (ADR 0089). Polls are 20 ms apart.
let dir = "";
let repo = "";
const LOST = "machine host_a: Host is not connected";

const git = (...args: string[]) =>
	execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@l", ...args], {
		cwd: repo,
		stdio: "ignore",
	});

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "gaffer-detached-"));
	repo = join(dir, "repo");
	execFileSync("mkdir", ["-p", repo]);
	execFileSync("git", ["init", "-q", "-b", "main"], { cwd: repo });
	writeFileSync(join(repo, "a.txt"), "a\n");
	git("add", "-A");
	git("commit", "-q", "-m", "init");
	process.env.GAFFER_CHECKS_ACTIVE = join(dir, "active");
});

afterEach(() => {
	writeFileSync(join(dir, "gate"), "");
	rmSync(dir, { recursive: true, force: true });
	delete process.env.GAFFER_CHECKS_ACTIVE;
});

const detached: Detached = {
	on: async () => true,
	sleep: abortableSleep,
	pollMs: 20,
	patienceMs: 200,
};

// Counts its starts in a file, then waits for the gate file.
const gated = () =>
	`echo run >> '${join(dir, "starts")}'; while [ ! -f '${join(dir, "gate")}' ]; do sleep 0.02; done; echo done`;
const starts = () =>
	existsSync(join(dir, "starts"))
		? readFileSync(join(dir, "starts"), "utf8").trim().split("\n").length
		: 0;
const check = (
	command: string,
	name = "ABC-1.check_tests.v1",
	timeoutMs = 60_000,
) => ({
	cwd: repo,
	command,
	name,
	timeoutMs,
	maxBytes: 20_000,
});
const runsDir = () =>
	join(
		execFileSync("git", ["rev-parse", "--absolute-git-dir"], {
			cwd: repo,
			encoding: "utf8",
		}).trim(),
		"gaffer-checks",
	);
const open = () => writeFileSync(join(dir, "gate"), "");
const waitFor = async (done: () => boolean) => {
	for (let round = 0; round < 300 && !done(); round += 1) {
		await abortableSleep(20);
	}
};

describe("detachedRun", () => {
	it("returns the exit code and the output of the command", async () => {
		expect(
			await detachedRun(realExec, check("echo hello; exit 0"), detached),
		).toEqual({
			ok: true,
			code: 0,
			stdout: "",
			output: "hello\n",
		});
		expect(
			await detachedRun(
				realExec,
				check("echo bad >&2; exit 3", "ABC-1.other.v1"),
				detached,
			),
		).toMatchObject({
			ok: false,
			code: 3,
			output: "bad\n",
		});
	});

	it("keeps the exit code of a check with a long output, and never passes an unreadable answer", async () => {
		const exec: Exec = async (file, args, cwd, signal) => {
			const result = await realExec(file, args, cwd, signal);

			// As the exec keeps only the last 20 000 characters.
			return { ...result, stdout: result.stdout.slice(-20_000) };
		};
		const long = check(
			"head -c 40000 /dev/zero | tr '\\0' x; exit 1",
			"ABC-1.long.v1",
		);

		expect(
			await detachedRun(exec, { ...long, maxBytes: 16_000 }, detached),
		).toMatchObject({ ok: false, code: 1 });

		const garbled: Exec = async () => ({
			ok: true,
			code: 0,
			stdout: "xxxx",
			output: "",
		});

		expect(await detachedRun(garbled, check("true"), detached)).toMatchObject({
			ok: false,
		});
	});

	it("attaches to the live run after an engine restart instead of starting a second copy", async () => {
		const crash = new Error("engine stopped");
		let polls = 0;
		// The first engine dies on its second poll: the run on the machine goes on.
		const dying: Exec = async (...args) => {
			polls += 1;

			if (polls === 2) {
				throw crash;
			}

			return realExec(...args);
		};

		await expect(detachedRun(dying, check(gated()), detached)).rejects.toBe(
			crash,
		);
		expect(starts()).toBe(1);

		const second = detachedRun(realExec, check(gated()), detached);

		await abortableSleep(100);
		open();
		expect(await second).toMatchObject({ ok: true, output: "done\n" });
		expect(starts()).toBe(1);

		// A third run of the same name and HEAD reads the result without running anything.
		expect(await detachedRun(realExec, check(gated()), detached)).toMatchObject(
			{ ok: true },
		);
		expect(starts()).toBe(1);
	});

	it("keeps polling through a dropped link and reads the result when it is back", async () => {
		let polls = 0;
		const flaky: Exec = async (file, args, cwd, signal) => {
			polls += 1;

			if (polls >= 2 && polls <= 5) {
				return { ok: false, code: null, stdout: "", output: LOST };
			}

			if (polls === 6) {
				open();
			}

			return realExec(file, args, cwd, signal);
		};

		expect(await detachedRun(flaky, check(gated()), detached)).toMatchObject({
			ok: true,
		});
		expect(starts()).toBe(1);
	});

	it("reports the lost link after its patience, and a later run attaches to the run that went on", async () => {
		let down = false;
		const link: Exec = async (...args) =>
			down
				? { ok: false, code: null, stdout: "", output: LOST }
				: realExec(...args);
		const first = detachedRun(link, check(gated()), detached);

		await waitFor(() => starts() === 1);
		down = true;
		expect(await first).toEqual({
			ok: false,
			code: null,
			stdout: "",
			output: LOST,
		});

		down = false;
		open();
		expect(await detachedRun(link, check(gated()), detached)).toMatchObject({
			ok: true,
		});
		expect(starts()).toBe(1);
	});

	it("starts a run again whose process died without an exit code", async () => {
		const crash = new Error("engine stopped");
		let polls = 0;
		const dying: Exec = async (...args) => {
			polls += 1;

			if (polls === 2) {
				throw crash;
			}

			return realExec(...args);
		};

		await expect(detachedRun(dying, check(gated()), detached)).rejects.toBe(
			crash,
		);
		const [run] = readdirSync(runsDir());
		const pid = readFileSync(join(runsDir(), run ?? "", "pid"), "utf8").trim();

		execFileSync("kill", ["-9", `-${pid}`]);
		open();
		expect(await detachedRun(realExec, check(gated()), detached)).toMatchObject(
			{ ok: true },
		);
		expect(starts()).toBe(2);
	});

	it("starts a run again that dies while it is polled, at most twice", async () => {
		const killFirst = async () => {
			await waitFor(() => starts() >= 1);
			const [run] = readdirSync(runsDir());
			const pid = readFileSync(
				join(runsDir(), run ?? "", "pid"),
				"utf8",
			).trim();

			execFileSync("kill", ["-9", `-${pid}`]);
		};
		const running = detachedRun(realExec, check(gated()), detached);

		await killFirst();
		await waitFor(() => starts() === 2);
		open();
		expect(await running).toMatchObject({ ok: true });
		expect(starts()).toBe(2);
	});

	it("waits while another check runs on the machine", async () => {
		const first = detachedRun(
			realExec,
			check(gated(), "ABC-1.check_tests.v1"),
			detached,
		);

		await waitFor(() => starts() === 1);
		let replies = 0;
		const counting: Exec = async (...args) => {
			const result = await realExec(...args);

			if (result.stdout.startsWith(ReplyKind.Busy)) {
				replies += 1;
			}

			return result;
		};
		const second = detachedRun(
			counting,
			check(gated(), "ABC-2.check_tests.v1"),
			detached,
		);

		await waitFor(() => replies >= 2);
		expect(starts()).toBe(1);
		open();
		await Promise.all([first, second]);
		expect(starts()).toBe(2);
	});

	it("stops a run past its timeout and says it timed out", async () => {
		const result = await detachedRun(
			realExec,
			check(`echo begun; ${gated()}`, "ABC-1.slow.v1", 1_000),
			detached,
		);

		expect(result).toEqual({
			ok: false,
			code: null,
			stdout: "",
			output: "begun\n\ntimed out",
		});
		open();
		await abortableSleep(100);
		expect(readFileSync(join(dir, "starts"), "utf8").trim()).toBe("run");
	});

	it("stops the run on the machine when the step is aborted", async () => {
		const abort = new AbortController();
		const run = detachedRun(realExec, check(gated()), detached, abort.signal);

		await waitFor(() => starts() === 1);
		abort.abort(new Error("stopped by a person"));
		await expect(run).rejects.toThrow("stopped by a person");
		const [name] = readdirSync(runsDir());
		const pid = readFileSync(join(runsDir(), name ?? "", "pid"), "utf8").trim();

		await abortableSleep(100);
		expect(() =>
			execFileSync("kill", ["-0", pid], { stdio: "ignore" }),
		).toThrow();
	});

	it("runs again for a new commit: a result belongs to the HEAD it checked", async () => {
		open();
		await detachedRun(realExec, check(gated()), detached);
		await detachedRun(realExec, check(gated()), detached);
		expect(starts()).toBe(1);
		writeFileSync(join(repo, "c.txt"), "c\n");
		git("add", "-A");
		git("commit", "-q", "-m", "three");
		await detachedRun(realExec, check(gated()), detached);
		expect(starts()).toBe(2);
	});

	it("removes the runs of an older HEAD when a new commit starts one", async () => {
		await detachedRun(realExec, check("true"), detached);
		writeFileSync(join(repo, "b.txt"), "b\n");
		git("add", "-A");
		git("commit", "-q", "-m", "two");
		await detachedRun(realExec, check("true"), detached);

		const head = execFileSync("git", ["rev-parse", "--short=12", "HEAD"], {
			cwd: repo,
			encoding: "utf8",
		}).trim();

		expect(readdirSync(runsDir())).toEqual([`ABC-1.check_tests.v1-${head}`]);
	});
});
