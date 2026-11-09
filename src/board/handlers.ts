import { setupHandlers } from "../setup/index.js";
import { buildActions } from "./actions.js";
import { specActionHandlers } from "./actions-flow.js";
import { budgetActions } from "./budget-actions.js";
import { closeActions } from "./close-actions.js";
import { importHandlers } from "./import-handlers.js";
import { readHandlers } from "./reads.js";
import { realProject } from "./real-project.js";
import { stubHandlers } from "./stubs.js";
import type { BoardPorts } from "./types.js";
import { writeHandlers } from "./writes.js";

// Every handler whose input names a project refuses the virtual "all" tracker (realProject), except the
// reads board, layout and activity that serve it.
export const boardHandlers = (ports: BoardPorts) => {
	const writes = writeHandlers(ports);
	const stubs = stubHandlers(ports);
	const setup = setupHandlers(ports);

	return {
		...readHandlers(ports),
		...writes,
		create: realProject(writes.create),
		...buildActions(ports),
		...budgetActions(ports),
		...specActionHandlers(ports),
		...closeActions(ports),
		...stubs,
		...importHandlers(ports),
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
