import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import { killGroup } from "./kill.js";
import { runWith } from "./run.js";
import type { Scripts } from "./types.js";
import type { ScriptHost } from "./types-child.js";

export const realHost: ScriptHost = {
	spawn: (file, args, options) =>
		spawn(file, args, { ...options, stdio: ["ignore", "pipe", "pipe"] }),
	kill: killGroup,
	env: process.env,
	node: process.execPath,
};

export const realScripts: Scripts = {
	run: (request, signal) => runWith(realHost, request, signal),
	exists: (path) =>
		access(path).then(
			() => true,
			() => false,
		),
};
