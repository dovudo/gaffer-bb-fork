import { advanceBranch, checkedOutAt, createBranch } from "./advance.js";
import { branchOf, isClean } from "./checkout.js";
import {
	aheadCount,
	commitAll,
	commitLines,
	diffStat,
	isDirty,
} from "./inspect.js";
import { fastForward, rebaseOnto, revertRange } from "./merge.js";
import { numstat } from "./numstat.js";
import { headOf, revParse } from "./refs.js";
import { shell } from "./run.js";
import type { Exec } from "./types.js";
import {
	addDetachedWorktree,
	ensureWorktree,
	removeWorktree,
} from "./worktree.js";

const bind =
	<Args extends unknown[], Out>(
		fn: (exec: Exec, ...args: Args) => Out,
		exec: Exec,
	) =>
	(...args: Args): Out =>
		fn(exec, ...args);

// Every git function with the process boundary fixed; effects take this, tests fake it.
export const bindGit = (exec: Exec) => ({
	// A program with arguments, no shell: `gh` and `git push` go through the same boundary (ADR 0042).
	exec,
	run: (command: string, cwd: string, signal?: AbortSignal) =>
		shell(exec, command, cwd, signal),
	ensureWorktree: bind(ensureWorktree, exec),
	removeWorktree: bind(removeWorktree, exec),
	addDetachedWorktree: bind(addDetachedWorktree, exec),
	revParse: bind(revParse, exec),
	headOf: bind(headOf, exec),
	isDirty: bind(isDirty, exec),
	commitAll: bind(commitAll, exec),
	aheadCount: bind(aheadCount, exec),
	commitLines: bind(commitLines, exec),
	diffStat: bind(diffStat, exec),
	numstat: bind(numstat, exec),
	rebaseOnto: bind(rebaseOnto, exec),
	fastForward: bind(fastForward, exec),
	revertRange: bind(revertRange, exec),
	isClean: bind(isClean, exec),
	branchOf: bind(branchOf, exec),
	checkedOutAt: bind(checkedOutAt, exec),
	advanceBranch: bind(advanceBranch, exec),
	createBranch: bind(createBranch, exec),
});

export type Git = ReturnType<typeof bindGit>;
