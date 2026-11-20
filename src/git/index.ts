export { advanceBranch, checkedOutAt, createBranch } from "./advance.js";
export { bindGit, type Git } from "./bind.js";
export { branchOf, isClean } from "./checkout.js";
export { realExec } from "./exec.js";
export {
	aheadCount,
	commitAll,
	commitLines,
	diffStat,
	isDirty,
} from "./inspect.js";
export { fastForward, rebaseOnto, revertRange } from "./merge.js";
export { numstat } from "./numstat.js";
export { headOf, revParse } from "./refs.js";
export type { Exec, ExecResult, FileChange, GitOutcome } from "./types.js";
export {
	addDetachedWorktree,
	ensureWorktree,
	removeWorktree,
} from "./worktree.js";
