// Shared specs for versioned tests, built from KANBAN_SPEC copies with src/spec/test-spec.ts helpers.
// Each must pass parseFlowSpec (test/integration/version-specs.integration.test.ts).

export { BOARD_SPEC, FACES_SPEC } from "./version-board.js";
export {
	BACKLOG_WORK_SPEC,
	DEPLOY_GOTO_SPEC,
	DEPLOY_MERGE_SPEC,
	LABEL_SPEC,
	SOFT_CANCEL_SPEC,
} from "./version-effects.js";
export { RETARGET_SPEC, SECURITY_SPEC } from "./version-security.js";
export { NO_TODO_SPEC, V1_SPEC } from "./version-stages.js";
