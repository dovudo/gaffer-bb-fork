import { flowApply } from "./flow-apply.js";
import { flowHistory } from "./flow-history.js";
import { flowMigrate } from "./flow-migrate.js";
import { flowRollback } from "./flow-rollback.js";
import { flowShow } from "./flow-show.js";
import { flowValidate } from "./flow-validate.js";
import type { CliDeps } from "./types.js";

// ADRs 0030–0032.
export const flowCommands = (deps: CliDeps) => ({
	"flow show": flowShow(deps),
	"flow history": flowHistory(deps),
	"flow validate": flowValidate(deps),
	"flow apply": flowApply(deps),
	"flow migrate": flowMigrate(deps),
	"flow rollback": flowRollback(deps),
});
