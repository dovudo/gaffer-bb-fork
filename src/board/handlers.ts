import { setupHandlers } from "../setup/index.js";
import { buildActions } from "./actions.js";
import { specActionHandlers } from "./actions-flow.js";
import { backlogHandlers } from "./backlog-handlers.js";
import { briefHandlers } from "./brief-handlers.js";
import { budgetActions } from "./budget-actions.js";
import { closeActions } from "./close-actions.js";
import { digestHandlers } from "./digest-handlers.js";
import { goalHandlers } from "./goal-handlers.js";
import { hermesHandlers } from "./hermes-handlers.js";
import { intakeHandlers } from "./intake-handlers.js";
import { linkHandlers } from "./link-handlers.js";
import { managerHandlers } from "./manager-handlers.js";
import { newTaskOptionsOf } from "./new-task-options.js";
import { planHandlers } from "./plan-handlers.js";
import { projectHandlers } from "./project-handlers.js";
import { questionHandlers } from "./question-handlers.js";
import { readHandlers } from "./reads.js";
import { realProject } from "./real-project.js";
import { relationHandlers } from "./relations.js";
import { reviewReturnHandlers } from "./review-returns.js";
import { reviewerHandlers } from "./reviewer-handlers.js";
import { ruleHandlers } from "./rule-handlers.js";
import { stubHandlers } from "./stubs.js";
import { syncHandlers } from "./sync-handlers.js";
import { taskContractHandlers } from "./task-contract-handlers.js";
import { triageHandlers } from "./triage-handlers.js";
import type { BoardPorts } from "./types.js";
import { writeHandlers } from "./writes.js";

// Every handler whose input names a project refuses the virtual "all" tracker (realProject), except the
// reads board, layout and activity that serve it.
export const boardHandlers = (ports: BoardPorts) => {
	const writes = writeHandlers(ports);
	const stubs = stubHandlers(ports);
	const setup = setupHandlers(ports);
	const plans = planHandlers(ports);
	const link = linkHandlers(ports);
	const intake = intakeHandlers(ports);
	const projects = projectHandlers(ports);

	return {
		...readHandlers(ports),
		...writes,
		create: realProject(writes.create),
		...buildActions(ports),
		...budgetActions(ports),
		...specActionHandlers(ports),
		...closeActions(ports),
		...stubs,
		...triageHandlers(ports),
		...hermesHandlers(ports),
		...goalHandlers(ports),
		...syncHandlers(ports),
		...backlogHandlers(ports),
		...relationHandlers(ports),
		...plans,
		...taskContractHandlers(ports),
		...link,
		...intake,
		...projects,
		...questionHandlers(ports),
		...briefHandlers(ports),
		...digestHandlers(ports),
		...managerHandlers(ports),
		...reviewerHandlers(ports),
		...ruleHandlers(ports),
		...reviewReturnHandlers(ports),
		newTaskOptions: realProject((input: { tracker: string }) =>
			newTaskOptionsOf(ports, input.tracker),
		),
		planCreate: realProject(plans.planCreate),
		projectLink: realProject(link.projectLink),
		projectArchive: realProject(projects.projectArchive),
		projectRename: realProject(projects.projectRename),
		projectDelete: realProject(projects.projectDelete),
		intakeStart: realProject(intake.intakeStart),
		configGet: realProject(stubs.configGet),
		configSet: realProject(stubs.configSet),
		configReset: realProject(stubs.configReset),
		setupState: realProject(setup.setupState),
		flowPreview: realProject(setup.flowPreview),
		setupApply: realProject(setup.setupApply),
		describeFlow: realProject(setup.describeFlow),
		flowDraft: realProject(setup.flowDraft),
		projectSettings: realProject(setup.projectSettings),
		saveSettings: realProject(setup.saveSettings),
	};
};
