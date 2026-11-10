import { ManageRefusal, type Refused } from "../project-manage/index.js";
import { fail } from "./errors.js";

const HINTS: Record<ManageRefusal, string> = {
	[ManageRefusal.Busy]:
		"run `bb gaffer-bb list` to see the tasks, or add --force",
	[ManageRefusal.EngineStarting]: "see `bb gaffer-bb status`",
	[ManageRefusal.HasTasks]:
		"move or cancel the tasks; a project with tasks is archived, not deleted",
	[ManageRefusal.NotArchived]: "run `bb gaffer-bb project archive <prefix>`",
	[ManageRefusal.NotFound]: "run `bb gaffer-bb project list --all`",
	[ManageRefusal.BadName]: "pass --name <name>",
	[ManageRefusal.BadPrefix]: "use A-Z and 0-9",
	[ManageRefusal.PrefixTaken]: "pass another --prefix",
};

// A refusal of project-manage in the CLI error shape: its message, its code and a way forward.
export const refused = (result: Refused): never =>
	fail(result.message, result.code, HINTS[result.code]);
