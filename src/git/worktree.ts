import { git, gitOut } from "./run.js";
import type { Exec } from "./types.js";

// Reuse the worktree at `path`, or add it on `branch` reset to `base`.
export const ensureWorktree = async (
	exec: Exec,
	repoPath: string,
	path: string,
	branch: string,
	base: string,
	signal?: AbortSignal,
) => {
	const current = await git(
		exec,
		["rev-parse", "--abbrev-ref", "HEAD"],
		path,
		signal,
	);

	if (current.ok && current.stdout.trim() === branch) {
		return { reused: true };
	}

	if (current.ok) {
		await removeWorktree(exec, repoPath, path, signal);
	}

	await gitOut(exec, ["worktree", "prune"], repoPath, signal);
	await gitOut(
		exec,
		["worktree", "add", "-B", branch, path, base],
		repoPath,
		signal,
	);

	return { reused: false };
};

// Installed dependencies are not in git: a fresh checkout has none, and a reviewer could not run the tests the
// criteria name ("vitest: not found"). Each dependency directory of the source checkout up to three levels
// deep (node_modules, .venv, venv) is linked into the copy at the same place; one that is already there stays.
// A link is not a directory to git, so a `node_modules/` ignore line misses it: such a path is added to the
// repository's info/exclude, which keeps the copy's status clean.
const LINK_DEPENDENCIES = `src=$1; dst=$2; cd "$src" || exit 0
find . -maxdepth 3 \\( -name node_modules -o -name .venv -o -name venv \\) -type d -prune -print |
while IFS= read -r dir; do
  [ -e "$dst/$dir" ] && continue
  mkdir -p "$dst/$(dirname "$dir")" && ln -s "$src/$dir" "$dst/$dir" || continue
  path=\${dir#./}
  git -C "$dst" check-ignore -q "$path" ||
    printf '/%s\\n' "$path" >> "$(git -C "$dst" rev-parse --path-format=absolute --git-path info/exclude)"
done
exit 0`;

export const linkDependencies = (
	exec: Exec,
	from: string,
	to: string,
	signal?: AbortSignal,
) => exec("sh", ["-c", LINK_DEPENDENCIES, "sh", from, to], from, signal);

// A detached checkout of `sha` at `path`, replacing whatever was there; for read-only reviewers. `repoPath` is
// the builder's worktree: its installed dependencies are linked in, so the reviewer can run the checks.
export const addDetachedWorktree = async (
	exec: Exec,
	repoPath: string,
	path: string,
	sha: string,
	signal?: AbortSignal,
) => {
	await git(exec, ["worktree", "remove", "--force", path], repoPath, signal);
	await gitOut(exec, ["worktree", "prune"], repoPath, signal);
	await gitOut(
		exec,
		["worktree", "add", "--detach", path, sha],
		repoPath,
		signal,
	);
	await linkDependencies(exec, repoPath, path, signal);
};

export const removeWorktree = async (
	exec: Exec,
	repoPath: string,
	worktreePath: string,
	signal?: AbortSignal,
) =>
	(
		await git(
			exec,
			["worktree", "remove", "--force", worktreePath],
			repoPath,
			signal,
		)
	).ok;
