import type { FocusSource } from "../focus/index.js";
import { fail } from "./errors.js";
import type { CliDeps } from "./types.js";

// The Focus reads and writes of the plugin server; absent while the board is not wired (tests without it).
export const focusOf = (deps: CliDeps): FocusSource =>
	deps.focus ??
	fail("the Focus queue is not available in this Gaffer", "unavailable");
