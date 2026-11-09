import type { Settings } from "../settings/index.js";
import { baseRefOf, fetchBase } from "./base-ref.js";
import type { Ports } from "./ports.js";
import { type Run, say } from "./say.js";

export const claimSteps = async (
	ports: Ports,
	run: Run,
	settings: Settings,
) => {
	const { git } = ports;
	const located = await run.step("resolve repo", (signal) =>
		ports.projects.locate(run.task.data.taskId, signal),
	);
	const repoPath = located.repoPath ?? settings.repoPath;
	const { prefix } = located;

	if (!repoPath) {
		throw new Error(
			`project ${prefix} has no repository: set a source path on its linked bb project or run bb gaffer-bb settings set --project ${prefix} --repo-path <path>`,
		);
	}

	const branch = `gaffer/${located.key.toLowerCase()}`;
	const worktreePath = `${settings.worktreeRoot}/${located.key}`;

	const base = baseRefOf(settings);

	await run.step("fetch base", async (signal) => {
		await fetchBase(ports, repoPath, settings, signal);

		return true;
	});

	const { reused, baseSha } = await run.step("worktree", async (signal) => ({
		...(await git.ensureWorktree(repoPath, worktreePath, branch, base, signal)),
		baseSha: await git.revParse(base, repoPath, signal),
	}));

	const install = settings.install;

	if (install) {
		await run.step("install", async (signal) => {
			const result = await git.run(install, worktreePath, signal);

			if (!result.ok) {
				throw new Error(`install failed: ${result.output.slice(-500)}`);
			}

			return true;
		});
	}

	await say(
		ports,
		run,
		`${reused ? "reused" : "created"} worktree ${worktreePath} on ${branch} (base ${base} ${baseSha.slice(0, 7)})`,
	);

	return { repoPath, worktreePath, branch, baseSha };
};
