export const workspaceRules = (worktreePath: string, branch: string) =>
	`Work ONLY in ${worktreePath} (cd there first), commit your changes on branch ${branch}, do not push, do not switch branches. ` +
	"Do not change the task status yourself. When finished, just stop: Gaffer verifies and merges automatically.";
