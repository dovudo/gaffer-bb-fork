import { settingsSet } from "./settings-set.js";
import { settingsShow } from "./settings-show.js";
import type { CliDeps } from "./types.js";

export const settingsCommands = (deps: CliDeps) => ({
	"settings show": settingsShow(deps),
	"settings set": settingsSet(deps),
});
