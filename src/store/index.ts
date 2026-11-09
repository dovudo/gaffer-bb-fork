import type Database from "better-sqlite3";
import { commentFunctions } from "./comments.js";
import { coreTaskFunctions } from "./core-tasks.js";
import { flowMigrationFunctions } from "./flow-migrations.js";
import { flowVersionFunctions } from "./flow-versions.js";
import { labelFunctions } from "./labels.js";
import { presetFunctions } from "./presets.js";
import { projectFunctions } from "./projects.js";
import { settingFunctions } from "./settings.js";
import { taskPinFunctions } from "./task-pins.js";
import { taskFunctions } from "./tasks.js";
import { threadFunctions } from "./threads.js";

export { isInvalidSettings } from "./settings-error.js";
export { migrations } from "./sql.js";
export {
	type Comment,
	CommentKind,
	type CoreTask,
	type FlowMigration,
	type FlowVersion,
	LiveStatus,
	type Preset,
	Priority,
	type Project,
	REFERENCE_PRESET,
	Stage,
	type Task,
	type TaskPin,
	type TaskThread,
} from "./types.js";

// The database must already be migrated (see `migrations`).
export const createStore = (db: Database.Database) => {
	db.pragma("foreign_keys = ON");

	return {
		...projectFunctions(db),
		...taskFunctions(db),
		...labelFunctions(db),
		...commentFunctions(db),
		...presetFunctions(db),
		...threadFunctions(db),
		...coreTaskFunctions(db),
		...settingFunctions(db),
		...flowVersionFunctions(db),
		...taskPinFunctions(db),
		...flowMigrationFunctions(db),
	};
};

export type Store = ReturnType<typeof createStore>;
