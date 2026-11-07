import { describe, expect, it } from "vitest";
import { childEnv, runtimeEnv, startError } from "./launch.js";

describe("childEnv", () => {
	it("keeps only set allowlisted vars and lets the request override them", () => {
		expect(
			childEnv(
				{ PATH: "/bin", HOME: undefined, SECRET: "x" },
				{ PATH: "/own", GAFFER_TASK_ID: "t1" },
			),
		).toEqual({ PATH: "/own", GAFFER_TASK_ID: "t1" });
	});
});

describe("startError", () => {
	it("cleans the message and names PATH only for bash", () => {
		expect(
			startError("/usr/bin/node", { PATH: "/bin" }, new Error("bad\u001b[0m")),
		).toBe("could not start /usr/bin/node: bad[0m");
		expect(startError("bash", {}, "gone")).toBe(
			"could not start bash: gone (PATH=)",
		);
	});
});

describe("runtimeEnv", () => {
	// bb runs plugins in Electron with ELECTRON_RUN_AS_NODE=1; the child is Electron again (host.node is
	// process.execPath), and without the flag it starts the desktop app, exits 0 and the script never runs.
	it("passes ELECTRON_RUN_AS_NODE to a script child when the host has it", () => {
		expect(
			runtimeEnv(
				{ ELECTRON_RUN_AS_NODE: "1", SECRET: "x" },
				{ scriptPath: "/s.mjs" },
			),
		).toEqual({ ELECTRON_RUN_AS_NODE: "1" });
	});

	it("adds nothing under plain node, and nothing for a shell command", () => {
		expect(runtimeEnv({ PATH: "/bin" }, { scriptPath: "/s.mjs" })).toEqual({});
		expect(
			runtimeEnv({ ELECTRON_RUN_AS_NODE: "1" }, { command: "echo hi" }),
		).toEqual({});
	});
});
