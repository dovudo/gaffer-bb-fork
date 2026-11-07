import { taskCreate } from "./task-create.js";
import { taskList } from "./task-list.js";
import { taskShow } from "./task-show.js";
import { taskUpdate } from "./task-update.js";
import type { CliDeps } from "./types.js";

export const taskCommands = (deps: CliDeps) => ({
	create: taskCreate(deps),
	list: taskList(deps),
	show: taskShow(deps),
	update: taskUpdate(deps),
});
