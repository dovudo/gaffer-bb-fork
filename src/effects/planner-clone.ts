import { isPlannerDir, quoted, removePlannerDir } from "./planner-dir.js";
import type { Ports } from "./ports.js";

type GitPort = Pick<Ports, "git">;

export type CloneInput = {
	repoPath: string;
	root: string;
	directory: string;
	sha: string;
};

// What a git run by Gaffer must not pick up from the user's environment: credentials, ssh,
// repository redirection; the global and system config (hook templates, hooksPath, url rewrites) is
// switched off next to it.
const DROPPED = [
	"SSH_AUTH_SOCK",
	"GH_TOKEN",
	"GITHUB_TOKEN",
	"GH_ENTERPRISE_TOKEN",
	"GITHUB_ENTERPRISE_TOKEN",
	"GIT_ASKPASS",
	"SSH_ASKPASS",
	"GIT_SSH",
	"GIT_SSH_COMMAND",
	"GIT_DIR",
	"GIT_WORK_TREE",
	"GIT_INDEX_FILE",
	"GIT_OBJECT_DIRECTORY",
	"GIT_ALTERNATE_OBJECT_DIRECTORIES",
];

// Runs a program with that environment taken away, as far as the git port's exec allows: through `env`.
const clean = (
	ports: GitPort,
	file: string,
	args: string[],
	cwd: string,
	signal: AbortSignal,
) =>
	ports.git.exec(
		"env",
		[
			...DROPPED.flatMap((name) => ["-u", name]),
			"GIT_CONFIG_NOSYSTEM=1",
			"GIT_CONFIG_GLOBAL=/dev/null",
			"GIT_TERMINAL_PROMPT=0",
			file,
			...args,
		],
		cwd,
		signal,
	);

const must = async (
	ports: GitPort,
	file: string,
	args: string[],
	cwd: string,
	signal: AbortSignal,
) => {
	const result = await clean(ports, file, args, cwd, signal);

	if (!result.ok) {
		throw new Error(`${file} ${args.join(" ")}: ${result.output.trim()}`);
	}

	return result.stdout.trim();
};

// The branches the clone brought point elsewhere than the checked-out sha; the reflog's first line names
// the source repository.
const TIDY =
	'git for-each-ref --format="%(refname)" refs/heads | while read -r ref; do git update-ref -d "$ref"; done; rm -rf .git/logs';

// The planner's own repository: a full copy of the base, apart from the project's. No hard links
// and no alternates, so no file is shared with the repository; no remote and no path back to it; hooks off;
// the credential helper and the ssh command neutered. Checked out detached at `sha`.
export const cloneForPlanner = async (
	ports: GitPort,
	input: CloneInput,
	signal: AbortSignal,
): Promise<void> => {
	const { repoPath, root, directory, sha } = input;
	const hooks = `${directory}/.git/gaffer-no-hooks`;
	const git = (args: string[], cwd = directory) =>
		must(ports, "git", args, cwd, signal);

	// An earlier try that died halfway leaves a directory behind.
	await removePlannerDir(ports, root, directory, signal);
	await git(
		[
			"clone",
			"--no-checkout",
			"--no-hardlinks",
			"--template=",
			"--",
			repoPath,
			directory,
		],
		"/",
	);
	await git(["remote", "remove", "origin"]);
	await must(ports, "mkdir", ["-p", hooks], directory, signal);
	await git(["config", "core.hooksPath", hooks]);
	await git(["config", "credential.helper", ""]);
	await git(["config", "core.sshCommand", "false"]);
	await git(["checkout", "-q", "--detach", sha]);
	await must(ports, "bash", ["-c", TIDY], directory, signal);
};

// What the clone must be; throws the first thing it is not. Run after cloneForPlanner, before the planner starts.
export const verifyClone = async (
	ports: GitPort,
	input: CloneInput,
	signal: AbortSignal,
): Promise<void> => {
	const { repoPath, root, directory, sha } = input;

	if (!isPlannerDir(root, directory)) {
		throw new Error(`${directory} is not a planner directory`);
	}

	const git = (args: string[]) => must(ports, "git", args, directory, signal);
	const remotes = await git(["remote"]);
	const head = await git(["rev-parse", "HEAD"]);
	const hooks = await git(["config", "--get", "core.hooksPath"]);
	const status = await git(["status", "--porcelain"]);
	const bare = await clean(
		ports,
		"bash",
		[
			"-c",
			`test ! -e .git/objects/info/alternates && test -z "$(ls -A ${quoted(hooks)})" && ! grep -sqF -- ${quoted(repoPath)} .git/config .git/HEAD .git/packed-refs`,
		],
		directory,
		signal,
	);

	if (remotes !== "") {
		throw new Error(`the planner's clone has a remote: ${remotes}`);
	}

	if (head !== sha) {
		throw new Error(`the planner's clone is at ${head}, not ${sha}`);
	}

	if (status !== "") {
		throw new Error("the planner's clone is not clean");
	}

	if (!bare.ok) {
		throw new Error(
			"the planner's clone shares objects, has hooks or names the repository",
		);
	}
};
