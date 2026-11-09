import type { Store } from "../store/index.js";

// The store functions engine code calls; the flow version and migration names serve apply, migrate and reconcile.
export type EngineStore = Pick<
	Store,
	| "getTaskById"
	| "listTasks"
	| "getCoreTask"
	| "findByCoreTask"
	| "linkCoreTask"
	| "setStage"
	| "addComment"
	| "getProject"
	| "listTaskThreads"
	| "addFlowVersion"
	| "listFlowVersions"
	| "latestFlowVersion"
	| "taskPins"
	| "taskFlowVersion"
	| "setTaskFlowVersion"
	| "addFlowMigration"
	| "flowMigrationOf"
	| "projectFlowMigrations"
	| "allFlowMigrations"
	| "removeFlowMigration"
	| "blockersOf"
	| "getPlanData"
	| "savePlanData"
	| "planEpicIds"
	| "autostartTasks"
	| "setAutostart"
	| "strandedBlocks"
>;
