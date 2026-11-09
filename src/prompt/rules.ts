export const workspaceRules = (worktreePath: string, branch: string) =>
	`Work ONLY in ${worktreePath} (cd there first), commit your changes on branch ${branch}, do not push, do not switch branches. ` +
	"Do not change the task status yourself. When finished, just stop: Gaffer verifies and merges automatically.";

// A task without git (workdir block): a plain directory and a report instead of commits.
export const plainRules = (directory: string) =>
	`Work in ${directory} (cd there first); it is this task's own directory. This task changes no repository: do not create git commits or branches. ` +
	"Do not change the task status yourself. When finished, end with a short report of what you did and what is left: a person checks it.";
