import { defineRpcContract } from "@get-bb/plugin-sdk";
import { z } from "zod";
import { setupContract } from "../setup/index.js";
import { backlogContract } from "./contract-backlog.js";
import { briefContract } from "./contract-brief.js";
import { digestContract } from "./contract-digest.js";
import { goalContract } from "./contract-goal.js";
import { hermesContract } from "./contract-hermes.js";
import { intakeContract } from "./contract-intake.js";
import { linkContract } from "./contract-link.js";
import { managerContract } from "./contract-manager.js";
import { newTaskContract } from "./contract-new-task.js";
import { planContract } from "./contract-plan.js";
import { projectsContract } from "./contract-projects.js";
import { questionContract } from "./contract-questions.js";
import { reviewReturnContract } from "./contract-review-returns.js";
import { reviewersContract } from "./contract-reviewers.js";
import { rulesContract } from "./contract-rules.js";
import { syncContract } from "./contract-sync.js";
import { taskContractContract } from "./contract-task.js";
import { triageContract } from "./contract-triage.js";
import * as input from "./inputs.js";
import { runActionInput } from "./inputs-flow.js";
import {
	deleteResult,
	detailPaused,
	taskDetail,
	writeResult,
} from "./schema-detail.js";
import { flowStats, flowStatsInput } from "./schema-flow.js";
import { boardLayout } from "./schema-layout.js";
import { activityEvent, attention, boardRow, tracker } from "./schema-row.js";
import * as stub from "./schema-stubs.js";
import { taskSteps, taskUsage } from "./schema-stubs.js";

// The old Gaffer board contract, trimmed to what the board UI calls, plus layout, retry and runAction
// (ADRs 0022, 0025; setup 0026–0028).
export const rpcContract = defineRpcContract({
	projects: { input: input.projectsInput, output: z.array(tracker) },
	board: { input: input.trackerInput, output: z.array(boardRow) },
	layout: { input: input.trackerInput, output: boardLayout },
	task: { input: input.keyInput, output: taskDetail },
	activity: { input: input.trackerInput, output: z.array(activityEvent) },
	attention: { input: input.emptyInput, output: attention },
	flowStats: { input: flowStatsInput, output: flowStats },
	steps: { input: input.keyInput, output: taskSteps },
	create: { input: input.createInput, output: taskDetail },
	update: { input: input.updateInput, output: writeResult },
	edit: { input: input.editInput, output: writeResult },
	comment: { input: input.commentInput, output: taskDetail },
	move: { input: input.moveInput, output: writeResult },
	stop: { input: input.stopInput, output: writeResult },
	cancel: { input: input.versionInput, output: writeResult },
	retry: { input: input.versionInput, output: writeResult },
	continueBudget: { input: input.continueBudgetInput, output: writeResult },
	runAction: { input: runActionInput, output: writeResult },
	approve: { input: input.keyInput, output: detailPaused },
	requestChanges: { input: input.requestChangesInput, output: taskDetail },
	rebuild: { input: input.versionInput, output: writeResult },
	investigate: {
		input: input.keyInput,
		output: z.object({ threadId: z.string() }).strict(),
	},
	resolveConflicts: { input: input.versionInput, output: writeResult },
	adopt: { input: input.keyInput, output: detailPaused },
	markMerged: { input: input.markMergedInput, output: writeResult },
	revert: { input: input.revertInput, output: detailPaused },
	release: { input: input.versionInput, output: writeResult },
	setStatus: { input: input.setStatusInput, output: writeResult },
	delete: { input: input.deleteInput, output: deleteResult },
	pool: { input: input.emptyInput, output: stub.poolState },
	usage: { input: input.usageInput, output: taskUsage },
	configGet: { input: input.projectInput, output: stub.configView },
	configSet: { input: input.configSetInput, output: stub.configResult },
	configReset: { input: input.configResetInput, output: stub.configResult },
	relate: { input: input.edgeInput, output: taskDetail },
	unrelate: { input: input.edgeInput, output: taskDetail },
	trackerList: { input: input.emptyInput, output: z.array(stub.trackerRecord) },
	...setupContract,
	...triageContract,
	...hermesContract,
	...goalContract,
	...syncContract,
	...backlogContract,
	...planContract,
	...taskContractContract,
	...linkContract,
	...projectsContract,
	...intakeContract,
	...questionContract,
	...briefContract,
	...digestContract,
	...managerContract,
	...reviewersContract,
	...rulesContract,
	...reviewReturnContract,
	...newTaskContract,
});
